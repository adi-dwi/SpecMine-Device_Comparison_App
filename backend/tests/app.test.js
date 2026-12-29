import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../app.js";
import { getPool } from "../config/db.js";
import { hashPassword } from "../utils/passwords.js";

const withServer = async (app, callback, t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, "listening");
  return callback(`http://127.0.0.1:${server.address().port}`);
};

test("unknown API routes return the standard not-found response", async (t) => {
  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/no-such-route`);
    const body = await response.json();
    assert.equal(response.status, 404);
    assert.equal(body.code, "NOT_FOUND");
    assert.equal(typeof body.requestId, "string");
    assert.equal(response.headers.get("x-request-id"), body.requestId);
  }, t);
});

test("health endpoint reports database connectivity without exposing errors", async (t) => {
  t.mock.method(getPool(), "query", async () => ({ rows: [{ "?column?": 1 }] }));

  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "specmine-api");
    assert.equal(typeof body.requestId, "string");
  }, t);
});

test("health endpoint returns a generic degraded response on database failure", async (t) => {
  t.mock.method(getPool(), "query", async () => { throw new Error("private database detail"); });

  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`);
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.deepEqual(body, {
      status: "degraded",
      service: "specmine-api",
      requestId: body.requestId,
    });
    assert.equal(JSON.stringify(body).includes("private database detail"), false);
  }, t);
});

test("library routes reject unauthenticated requests before accessing user data", async (t) => {
  let queryCount = 0;
  t.mock.method(getPool(), "query", async () => {
    queryCount += 1;
    throw new Error("database must not be queried");
  });

  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/library/favorites`);
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.code, "UNAUTHORIZED");
    assert.equal(queryCount, 0);
  }, t);
});

test("favorites and saved comparison queries stay scoped to the authenticated user", async (t) => {
  const seenQueries = [];
  t.mock.method(getPool(), "query", async (sql, params) => {
    seenQueries.push({ sql, params });
    if (sql.includes("FROM user_sessions")) {
      return { rows: [{ id: "user-42", name: "Test User", email: "test@example.com" }] };
    }
    return { rows: [], rowCount: 0 };
  });

  await withServer(createApp(), async (baseUrl) => {
    const headers = { Authorization: "Bearer test-session-token" };
    const favoritesResponse = await fetch(`${baseUrl}/api/library/favorites`, { headers });
    assert.equal(favoritesResponse.status, 200);

    const comparisonId = "e66408e1-3f94-4c52-8a55-ce2c54f8a401";
    const deleteResponse = await fetch(`${baseUrl}/api/library/comparisons/${comparisonId}`, {
      method: "DELETE",
      headers,
    });
    assert.equal(deleteResponse.status, 204);

    const favoritesQuery = seenQueries.find(({ sql }) => sql.includes("FROM user_favorites f"));
    const deleteQuery = seenQueries.find(({ sql }) => sql.includes("DELETE FROM saved_comparisons"));
    assert.match(favoritesQuery.sql, /WHERE f\.user_id = \$1/);
    assert.deepEqual(favoritesQuery.params, ["user-42"]);
    assert.match(deleteQuery.sql, /WHERE user_id = \$1 AND id = \$2/);
    assert.deepEqual(deleteQuery.params, ["user-42", comparisonId]);
  }, t);
});

test("cookie-mode login hides the bearer token and issues an HttpOnly cookie", async (t) => {
  const passwordHash = await hashPassword("correct horse battery staple");
  t.mock.method(getPool(), "query", async (sql) => {
    if (sql.includes("FROM users")) {
      return { rows: [{ id: "user-42", name: "Test User", email: "test@example.com", password_hash: passwordHash, created_at: new Date() }] };
    }
    if (sql.includes("INSERT INTO user_sessions")) return { rows: [{ expires_at: new Date(Date.now() + 7 * 86_400_000) }] };
    throw new Error("Unexpected database query");
  });

  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Session-Mode": "cookie", Origin: "http://localhost:5173" },
      body: JSON.stringify({ email: "test@example.com", password: "correct horse battery staple" }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.data.token, undefined);
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    assert.match(response.headers.get("set-cookie"), /auth_session=/);
    assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  }, t);
});

test("legacy login clients still receive the existing bearer-token response", async (t) => {
  const passwordHash = await hashPassword("correct horse battery staple");
  t.mock.method(getPool(), "query", async (sql) => {
    if (sql.includes("FROM users")) {
      return { rows: [{ id: "user-42", name: "Test User", email: "test@example.com", password_hash: passwordHash, created_at: new Date() }] };
    }
    if (sql.includes("INSERT INTO user_sessions")) return { rows: [{ expires_at: new Date(Date.now() + 7 * 86_400_000) }] };
    throw new Error("Unexpected database query");
  });

  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "test@example.com", password: "correct horse battery staple" }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(typeof body.data.token, "string");
    assert.ok(body.data.token.length >= 60);
  }, t);
});

test("cookie-authenticated state changes require an allowed Origin", async (t) => {
  let queryCount = 0;
  t.mock.method(getPool(), "query", async () => {
    queryCount += 1;
    throw new Error("database must not be queried before Origin validation");
  });

  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/library/favorites/device-1`, {
      method: "POST",
      headers: { Cookie: "auth_session=opaque-token", "Content-Type": "application/json" },
      body: "{}",
    });
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.code, "CSRF_REJECTED");
    assert.equal(queryCount, 0);
  }, t);
});

test("HttpOnly cookie sessions authorize same-origin library changes", async (t) => {
  const seenQueries = [];
  t.mock.method(getPool(), "query", async (sql, params) => {
    seenQueries.push({ sql, params });
    if (sql.includes("FROM user_sessions")) {
      return { rows: [{ id: "user-42", name: "Test User", email: "test@example.com" }] };
    }
    return { rows: [], rowCount: 0 };
  });

  await withServer(createApp(), async (baseUrl) => {
    const comparisonId = "e66408e1-3f94-4c52-8a55-ce2c54f8a401";
    const response = await fetch(`${baseUrl}/api/library/comparisons/${comparisonId}`, {
      method: "DELETE",
      headers: {
        Cookie: "auth_session=opaque-token",
        Origin: "http://localhost:5173",
      },
    });
    assert.equal(response.status, 204);
    const deleteQuery = seenQueries.find(({ sql }) => sql.includes("DELETE FROM saved_comparisons"));
    assert.deepEqual(deleteQuery.params, ["user-42", comparisonId]);
  }, t);
});

test("session refreshes do not consume the auth mutation budget", async (t) => {
  t.mock.method(getPool(), "query", async (sql) => {
    if (sql.includes("FROM user_sessions")) {
      return { rows: [{ id: "user-42", name: "Test User", email: "test@example.com" }] };
    }
    if (sql.includes("FROM users")) return { rows: [] };
    throw new Error("Unexpected database query");
  });

  await withServer(createApp(), async (baseUrl) => {
    for (let i = 0; i < 25; i += 1) {
      const response = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: "Bearer test-session-token", "X-Forwarded-For": "192.0.2.42" },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
    }

    const loginResponses = [];
    for (let i = 0; i < 21; i += 1) {
      loginResponses.push(await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "192.0.2.42" },
        body: JSON.stringify({ email: `missing-${i}@example.com`, password: "wrong-password" }),
      }));
    }

    assert.ok(loginResponses.slice(0, 20).every((response) => response.status === 401));
    assert.equal(loginResponses[20].status, 429);
  }, t);
});

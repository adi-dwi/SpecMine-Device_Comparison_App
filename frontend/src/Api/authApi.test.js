import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { loginUser, getCurrentUser } from "./authApi.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("login opts into cookie-only sessions and includes credentials", async () => {
  let requestCount = 0;
  globalThis.fetch = async (url, options) => {
    requestCount += 1;
    assert.equal(options.credentials, "include");
    assert.equal(options.headers.Authorization, undefined);
    if (String(url).endsWith("/api/auth/login")) {
      assert.equal(options.headers["X-Session-Mode"], "cookie");
    }
    return new Response(JSON.stringify({ data: { user: { id: "user-1" } } }), { status: 200 });
  };

  assert.deepEqual(await loginUser({ email: "user@example.com", password: "correct horse battery staple" }), {
    user: { id: "user-1" },
  });
  assert.equal(requestCount, 2);
});

test("login reports when the secure cookie is unavailable", async () => {
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/api/auth/login")) {
      return new Response(JSON.stringify({ data: { user: { id: "user-1" } } }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: "Authorization token is required" }), { status: 401 });
  };

  await assert.rejects(
    loginUser({ email: "user@example.com", password: "correct horse battery staple" }),
    /secure session cookie was blocked/
  );
});

test("current-user requests rely on the HttpOnly cookie rather than a bearer token", async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.credentials, "include");
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify({ data: { user: { id: "user-1" } } }), { status: 200 });
  };

  assert.deepEqual(await getCurrentUser(), { user: { id: "user-1" } });
});

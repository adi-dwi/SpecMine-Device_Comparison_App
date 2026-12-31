import crypto from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../app.js";
import { getPool } from "../config/db.js";
import { hashPassword, needsRehash } from "../utils/passwords.js";

const PASSWORD = "correct horse battery staple";
const ORIGIN = "http://localhost:5173";

// Answers the account queries from one in-memory user and records every query.
const mockAccount = (t, passwordHash, id) => {
  const user = { id, name: "Test User", email: `${id}@example.com`, password_hash: passwordHash, created_at: new Date() };
  const queries = [];
  t.mock.method(getPool(), "query", async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes("INSERT INTO user_sessions")) return { rows: [{ expires_at: new Date(Date.now() + 86_400_000) }] };
    if (sql.includes("JOIN users u")) return { rows: [user] };
    if (sql.includes("WHERE email = $1 AND id != $2")) return { rows: [] };
    if (sql.includes("WHERE email = $1")) return { rows: params[0] === user.email ? [user] : [] };
    if (sql.includes("WHERE id = $1\n")) return { rows: [user] };
    if (sql.includes("UPDATE users")) return { rows: [user], rowCount: 1 };
    if (sql.includes("is_current")) {
      return { rows: [{ id: "session-1", created_at: new Date(), expires_at: new Date(), is_current: true }] };
    }
    return { rows: [], rowCount: 1 };
  });
  return { user, queries };
};

const startServer = async (t) => {
  const server = createApp().listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const send = (address) => (method, path, body, headers = {}) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/auth${path}`, {
      method,
      headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Forwarded-For": address, ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  return { send: send("192.0.2.1"), sendFrom: send };
};

const signedIn = { Cookie: "auth_session=opaque-token" };

test("signing in upgrades an older password hash and ends the browser's previous session", async (t) => {
  const salt = "0123456789abcdef0123456789abcdef";
  const olderHash = `scrypt:${salt}:${crypto.scryptSync(PASSWORD, salt, 64).toString("hex")}`;
  const { user, queries } = mockAccount(t, olderHash, "upgrade");
  const { send } = await startServer(t);

  const response = await send("POST", "/login", { email: user.email, password: PASSWORD }, signedIn);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");

  const upgrade = queries.find(({ sql }) => sql.startsWith("UPDATE users SET password_hash"));
  assert.deepEqual(upgrade.params.slice(0, 2), [user.id, olderHash]);
  assert.equal(needsRehash(upgrade.params[2]), false);
  assert.ok(queries.some(({ sql }) => sql.includes("SET revoked_at") && sql.includes("token_hash = $1")));
});

test("a wrong password on an older hash costs as much as an unknown email", async (t) => {
  const salt = "0123456789abcdef0123456789abcdef";
  const olderHash = `scrypt:${salt}:${crypto.scryptSync(PASSWORD, salt, 64).toString("hex")}`;
  const { user } = mockAccount(t, olderHash, "older");
  const { send } = await startServer(t);
  const costs = [];
  const { scrypt } = crypto;
  t.mock.method(crypto, "scrypt", (password, saltValue, length, options, callback) => {
    costs.push(options.N * options.r * options.p);
    return scrypt(password, saltValue, length, options, callback);
  });

  assert.equal((await send("POST", "/login", { email: "nobody@example.com", password: "wrong password" })).status, 401);
  const unknownEmailCost = Math.max(...costs.splice(0));
  assert.equal((await send("POST", "/login", { email: user.email, password: "wrong password" })).status, 401);
  assert.equal(costs.reduce((sum, cost) => sum + cost, 0), unknownEmailCost);
});

test("password guesses against one account stop at ten, whatever address they come from", async (t) => {
  const { user } = mockAccount(t, await hashPassword(PASSWORD), "guessed");
  const { sendFrom } = await startServer(t);
  const login = (index, email, password) => sendFrom(`198.51.100.${index}`)("POST", "/login", { email, password });

  for (let i = 0; i < 10; i += 1) assert.equal((await login(i, user.email, "wrong password")).status, 401);
  const blocked = await login(11, user.email, PASSWORD);
  const body = await blocked.json();
  assert.equal(blocked.status, 429);
  assert.equal(body.code, "RATE_LIMITED");
  assert.match(body.message, /Try again in 15 minutes/);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);

  assert.equal((await login(12, "someone-else@example.com", "wrong password")).status, 401);
});

test("a correct password clears earlier wrong guesses", async (t) => {
  const { user } = mockAccount(t, await hashPassword(PASSWORD), "forgetful");
  const { sendFrom } = await startServer(t);
  const login = (index, password) => sendFrom(`203.0.113.${index}`)("POST", "/login", { email: user.email, password });

  for (let i = 0; i < 9; i += 1) await login(i, "wrong password");
  assert.equal((await login(10, PASSWORD)).status, 200);
  assert.equal((await login(11, "wrong password")).status, 401);
});

test("with codes off, a new email address applies at once but still needs the current password", async (t) => {
  const { user, queries } = mockAccount(t, await hashPassword(PASSWORD), "direct-mover");
  const { send } = await startServer(t);
  const update = (body) => send("PUT", "/profile", body, signedIn);
  const newEmails = () => queries.filter(({ sql }) => sql.includes("UPDATE users")).map(({ params }) => params[2]);

  assert.equal((await update({ email: "direct@example.com" })).status, 400);
  assert.equal((await update({ email: "direct@example.com", currentPassword: "wrong password" })).status, 401);
  assert.deepEqual(newEmails(), []);
  assert.equal((await update({ name: user.name, email: "direct@example.com", currentPassword: PASSWORD })).status, 200);
  assert.deepEqual(newEmails(), ["direct@example.com"]);
});

test("with codes on, changing the email address leaves the old one until the new one is verified", async (t) => {
  process.env.EMAIL_CODES = "on";
  t.after(() => { delete process.env.EMAIL_CODES; });
  const { user, queries } = mockAccount(t, await hashPassword(PASSWORD), "mover");
  t.mock.method(console, "info", () => {});
  const { send } = await startServer(t);
  const update = (body) => send("PUT", "/profile", body, signedIn);
  const requests = () => queries.filter(({ sql }) => sql.includes("INSERT INTO email_verifications"));

  assert.equal((await update({ name: "New Name" })).status, 200);
  assert.equal((await update({ name: "New Name", email: user.email.toUpperCase() })).status, 200);

  const missing = await update({ email: "new@example.com" });
  assert.equal(missing.status, 400);
  assert.match((await missing.json()).message, /current password/);
  assert.equal((await update({ email: "new@example.com", currentPassword: "wrong password" })).status, 401);
  assert.equal(requests().length, 0);

  const accepted = await update({ email: "new@example.com", currentPassword: PASSWORD });
  const { data } = await accepted.json();
  assert.equal(accepted.status, 200);
  assert.equal(data.user.email, user.email);
  assert.equal(data.verification.email, "new@example.com");
  assert.deepEqual(requests()[0].params.slice(1, 4), ["change", "new@example.com", user.id]);
  assert.ok(queries.filter(({ sql }) => sql.includes("UPDATE users")).every(({ params }) => params[2] === null));
});

test("signed-in browsers can be listed without tokens and the others signed out", async (t) => {
  const { user, queries } = mockAccount(t, await hashPassword(PASSWORD), "lister");
  const { send } = await startServer(t);

  const list = await send("GET", "/sessions", null, signedIn);
  const { data } = await list.json();
  assert.deepEqual(Object.keys(data.sessions[0]).sort(), ["createdAt", "expiresAt", "id", "isCurrent"]);

  assert.equal((await send("DELETE", "/sessions/others", null, signedIn)).status, 204);
  const revoke = queries.find(({ sql }) => sql.includes("token_hash <> $2"));
  assert.equal(revoke.params[0], user.id);

  assert.equal((await send("DELETE", "/sessions/others", null, { ...signedIn, Origin: "https://evil.example" })).status, 403);
  assert.equal((await send("GET", "/sessions")).status, 401);
});

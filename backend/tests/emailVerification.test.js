import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../app.js";
import { getPool } from "../config/db.js";

const PASSWORD = "river-otter-lamp";

// Keeps the one pending request in memory and records what would be emailed.
const setUp = async (t, { mailStatus = 201 } = {}) => {
  const state = { pending: null, users: [], emails: [] };
  const query = async (sql, params) => {
    if (sql.includes("INSERT INTO email_verifications")) {
      const [id, purpose, email, userId, name, passwordHash, codeHash] = params;
      state.pending = { id, purpose, email, user_id: userId, name, password_hash: passwordHash, code_hash: codeHash, attempts: 0 };
      return { rows: [] };
    }
    if (sql.includes("SET attempts = attempts + 1")) {
      if (state.pending?.id !== params[0] || state.pending.attempts >= params[1]) return { rows: [] };
      state.pending.attempts += 1;
      return { rows: [{ ...state.pending }] };
    }
    if (sql.includes("DELETE FROM email_verifications")) {
      const removed = state.pending;
      state.pending = null;
      return { rows: removed ? [removed] : [] };
    }
    if (sql.includes("INSERT INTO users")) {
      const user = { id: 7, name: params[0], email: params[1], created_at: new Date(), email_verified_at: new Date() };
      state.users.push(user);
      return { rows: [user] };
    }
    if (sql.includes("INSERT INTO user_sessions")) return { rows: [{ expires_at: new Date() }] };
    return { rows: [] };
  };
  t.mock.method(getPool(), "query", query);
  t.mock.method(getPool(), "connect", async () => ({ query, on() {}, off() {}, release() {} }));
  t.mock.method(console, "error", () => {});

  const settings = { EMAIL_CODES: "on", BREVO_API_KEY: "test-key", EMAIL_FROM: "sender@example.com", BREVO_API_URL: "http://mail.test/send" };
  Object.assign(process.env, settings);
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url !== settings.BREVO_API_URL) return realFetch(url, options);
    state.emails.push(JSON.parse(options.body));
    return new Response("{}", { status: mailStatus });
  });

  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    for (const name of Object.keys(settings)) delete process.env[name];
    return new Promise((resolve) => server.close(resolve));
  });

  const post = async (path, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Session-Mode": "cookie" },
      body: JSON.stringify(body),
    });
    return { response, body: await response.json() };
  };
  return { state, post };
};

const register = (post, email) => post("/register", { name: "Meera Iyer", email, password: PASSWORD });
const sentCode = (state) => state.emails.at(-1).textContent.match(/\b\d{6}\b/)[0];

test("an account and session are created only after the emailed code is entered", async (t) => {
  const { state, post } = await setUp(t);
  const { response, body } = await register(post, "meera@example.com");
  const code = sentCode(state);

  assert.equal(response.status, 202);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(JSON.stringify(body).includes(code), false);
  assert.equal(JSON.stringify(state.pending).includes(PASSWORD), false);
  assert.equal(state.users.length, 0);

  const verificationId = body.data.verification.id;
  const wrong = await post("/verification/confirm", { verificationId, code: code === "123456" ? "654321" : "123456" });
  assert.equal(wrong.response.status, 400);
  assert.equal(wrong.body.code, "WRONG_CODE");
  assert.equal(state.users.length, 0);

  const right = await post("/verification/confirm", { verificationId, code });
  assert.equal(right.response.status, 201);
  assert.match(right.response.headers.get("set-cookie"), /auth_session=/);
  assert.equal(right.body.data.user.emailVerified, true);
  assert.equal(state.users.length, 1);

  assert.equal((await post("/verification/confirm", { verificationId, code })).response.status, 410);
});

test("a code stops working after five wrong tries", async (t) => {
  const { state, post } = await setUp(t);
  const { body } = await register(post, "guessing@example.com");
  const verificationId = body.data.verification.id;
  const code = sentCode(state);
  const wrongCode = code === "123456" ? "654321" : "123456";

  for (let i = 0; i < 5; i += 1) await post("/verification/confirm", { verificationId, code: wrongCode });
  assert.equal((await post("/verification/confirm", { verificationId, code })).response.status, 410);
  assert.equal(state.users.length, 0);
});

test("a code can't finish a request started in another browser", async (t) => {
  const { state, post } = await setUp(t);
  await register(post, "target@example.com");
  const { response } = await post("/verification/confirm", { verificationId: "123e4567-e89b-42d3-a456-426614174000", code: sentCode(state) });
  assert.equal(response.status, 410);
  assert.equal(state.users.length, 0);
});

test("registration says so when the email can't be sent and keeps nothing", async (t) => {
  const { state, post } = await setUp(t, { mailStatus: 401 });
  const { response, body } = await register(post, "unsent@example.com");
  assert.equal(response.status, 424);
  assert.equal(body.code, "EMAIL_NOT_SENT");
  assert.match(body.message, /couldn't send the email/);
  assert.equal(state.pending, null);
});

test("one address gets at most six codes an hour", async (t) => {
  const { state, post } = await setUp(t);
  for (let i = 0; i < 6; i += 1) assert.equal((await register(post, "flooded@example.com")).response.status, 202);
  assert.equal((await register(post, "flooded@example.com")).response.status, 429);
  assert.equal(state.emails.length, 6);
});

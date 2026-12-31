import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../app.js";
import { getPool } from "../config/db.js";

test("with codes off, registering signs the person in at once and asks for no code", async (t) => {
  const statements = [];
  const query = async (sql, params) => {
    statements.push(sql);
    if (sql.includes("INSERT INTO users")) {
      return { rows: [{ id: 7, name: params[0], email: params[1], created_at: new Date(), email_verified_at: null }] };
    }
    if (sql.includes("INSERT INTO user_sessions")) return { rows: [{ expires_at: new Date() }] };
    return { rows: [] };
  };
  t.mock.method(getPool(), "query", query);
  t.mock.method(getPool(), "connect", async () => ({ query, on() {}, off() {}, release() {} }));
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Session-Mode": "cookie" },
    body: JSON.stringify({ name: "Meera Iyer", email: "direct@example.com", password: "river-otter-lamp" }),
  });
  const { data } = await response.json();

  assert.equal(response.status, 201);
  assert.match(response.headers.get("set-cookie"), /auth_session=/);
  assert.equal(data.verification, undefined);
  assert.equal(data.user.email, "direct@example.com");
  assert.equal(data.user.canVerifyEmail, false);
  assert.equal(statements.some((sql) => sql.includes("email_verifications")), false);
});

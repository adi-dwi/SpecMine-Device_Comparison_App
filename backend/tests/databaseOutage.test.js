import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { createApp } from "../app.js";
import { getPool, withTransaction } from "../config/db.js";

const silenceErrors = (t) => t.mock.method(console, "error", () => {});

test("a dropped idle connection is logged instead of stopping the process", (t) => {
  const log = silenceErrors(t);
  assert.doesNotThrow(() => getPool().emit("error", new Error("terminating connection")));
  assert.match(log.mock.calls[0].arguments[0], /database_connection_lost/);
});

test("protected routes report an outage as 503 without the raw error", async (t) => {
  silenceErrors(t);
  t.mock.method(getPool(), "query", async () => {
    throw Object.assign(new Error("connect ECONNREFUSED db.internal:5432"), { code: "ECONNREFUSED" });
  });
  const server = createApp().listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/me`, {
    headers: { Authorization: "Bearer some-token" },
  });
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.code, "SERVICE_UNAVAILABLE");
  assert.doesNotMatch(JSON.stringify(body), /ECONNREFUSED|db\.internal/);
});

test("a connection lost during a transaction is discarded, not reused", async (t) => {
  const client = Object.assign(new EventEmitter(), { query: async () => ({ rows: [] }), release: t.mock.fn() });
  t.mock.method(getPool(), "connect", async () => client);
  const lost = new Error("terminating connection");

  await assert.rejects(withTransaction(async () => {
    client.emit("error", lost);
    throw lost;
  }), /terminating connection/);

  assert.equal(client.release.mock.calls[0].arguments[0], lost);
  assert.equal(client.listenerCount("error"), 0);
});

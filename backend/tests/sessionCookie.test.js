import test from "node:test";
import assert from "node:assert/strict";
import { clearSessionCookie, getSessionCookie, setSessionCookie } from "../utils/sessionCookie.js";

test("session cookie parsing handles multiple cookies and malformed encoding", () => {
  assert.equal(getSessionCookie({ headers: { cookie: "theme=dark; auth_session=opaque-token; path=/" } }), "opaque-token");
  assert.equal(getSessionCookie({ headers: { cookie: "auth_session=%E0%A4%A" } }), "");
  assert.equal(getSessionCookie({ headers: {} }), "");
});

test("session cookies are HttpOnly with environment-appropriate transport flags", () => {
  const previousEnv = process.env.NODE_ENV;
  const response = { setHeader(name, value) { this.headers ??= {}; this.headers[name] = value; } };

  try {
    process.env.NODE_ENV = "development";
    setSessionCookie(response, "opaque-token");
    assert.match(response.headers["Set-Cookie"], /HttpOnly/);
    assert.match(response.headers["Set-Cookie"], /SameSite=Lax/);
    assert.doesNotMatch(response.headers["Set-Cookie"], /; Secure/);

    process.env.NODE_ENV = "production";
    setSessionCookie(response, "opaque-token");
    assert.match(response.headers["Set-Cookie"], /SameSite=None; Secure; Partitioned/);
    assert.match(response.headers["Set-Cookie"], /Path=\/api/);
    clearSessionCookie(response);
    assert.match(response.headers["Set-Cookie"], /Max-Age=0/);
  } finally {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
  }
});

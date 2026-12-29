import { test } from "node:test";
import assert from "node:assert/strict";
import { getRedirectPath } from "./authRedirect.js";

test("signing in returns to the page that asked for it, with its query and hash", () => {
  assert.equal(getRedirectPath({ pathname: "/library", search: "?tab=saved", hash: "#top" }), "/library?tab=saved#top");
  assert.equal(getRedirectPath({ pathname: "/profile" }), "/profile");
});

test("signing in goes home when no page asked for it", () => {
  assert.equal(getRedirectPath(undefined), "/");
  assert.equal(getRedirectPath({}), "/");
});

import test from "node:test";
import assert from "node:assert/strict";
import { getSharedComparisonAction, parseSharedComparisonIds } from "./comparisonLink.js";

test("shared comparison IDs accept two or three bounded IDs", () => {
  assert.deepEqual(parseSharedComparisonIds("phone-1, tv_2,3"), ["phone-1", "tv_2", "3"]);
});

test("shared comparison IDs reject missing, duplicate, oversized, or unsafe IDs", () => {
  for (const value of [null, "", "one", "one,two,three,four", "one,one", "one,device/id", `one,${"x".repeat(81)}`]) {
    assert.equal(parseSharedComparisonIds(value), null, `expected ${String(value)} to be rejected`);
  }
});

test("shared comparison URL changes distinguish initialization, hydration, and reset", () => {
  assert.equal(getSharedComparisonAction(null, undefined), "initialize");
  assert.equal(getSharedComparisonAction("one,two", undefined), "load");
  assert.equal(getSharedComparisonAction("three,four", "one,two"), "load");
  assert.equal(getSharedComparisonAction("one,two", "one,two"), "unchanged");
  assert.equal(getSharedComparisonAction(null, "one,two"), "reset");
});

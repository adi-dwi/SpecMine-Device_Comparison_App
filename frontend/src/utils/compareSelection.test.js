import test from "node:test";
import assert from "node:assert/strict";
import { getSavedCompareIds, saveCompareIds } from "./compareSelection.js";

const useStorage = (initial = null) => {
  let value = initial;
  globalThis.window = {
    localStorage: { getItem: () => value, setItem: (_key, next) => { value = next; } },
  };
};

test("compare picks round-trip and stay within three devices", () => {
  useStorage();
  saveCompareIds(["phone-1", 26, "phone-3", "phone-4"]);
  assert.deepEqual(getSavedCompareIds(), ["phone-1", "26", "phone-3"]);
  saveCompareIds([]);
  assert.deepEqual(getSavedCompareIds(), []);
  delete globalThis.window;
});

test("compare picks ignore malformed, duplicate, or unsafe stored values", () => {
  useStorage("not json");
  assert.deepEqual(getSavedCompareIds(), []);
  useStorage(JSON.stringify({ version: 1, ids: ["a", "a", "../b", null] }));
  assert.deepEqual(getSavedCompareIds(), ["a"]);
  delete globalThis.window;
});

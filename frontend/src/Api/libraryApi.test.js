import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { getLibrary, removeFavorite } from "./libraryApi.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("library requests include cookies and do not require a JavaScript bearer token", async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.credentials, "include");
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify({ data: [] }), { status: 200 });
  };

  assert.deepEqual(await getLibrary(), { favorites: [], comparisons: [] });
});

test("library mutation requests retain their HTTP method when using cookie auth", async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.method, "DELETE");
    assert.equal(options.credentials, "include");
    return new Response(null, { status: 204 });
  };

  assert.equal(await removeFavorite("device-1"), null);
});

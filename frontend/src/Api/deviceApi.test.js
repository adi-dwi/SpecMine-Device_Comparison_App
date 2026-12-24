import test from "node:test";
import assert from "node:assert/strict";
import { getDeviceBrands, getDevicePage, getDevicesInRange, searchDevices } from "./deviceApi.js";

const withFetch = async (handler, run) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = handler;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
};

const jsonResponse = (body, ok = true) => ({ ok, json: async () => body });

test("getDevicePage serializes filters and unwraps the standard response envelope", async () => {
  await withFetch(async (url) => {
    const parsed = new URL(url, "http://localhost");
    assert.equal(parsed.pathname, "/api/devices");
    assert.equal(parsed.searchParams.get("q"), "Pixel & Pro");
    assert.equal(parsed.searchParams.get("page"), "2");
    assert.equal(parsed.searchParams.get("maxPrice"), "80000");
    return jsonResponse({ data: [{ id: 1 }, null, "invalid"], meta: { page: 2, totalPages: 4 } });
  }, async () => {
    assert.deepEqual(await getDevicePage({ page: 2, q: "Pixel & Pro", maxPrice: "80000", ignored: "" }), {
      data: [{ id: 1 }],
      meta: { page: 2, totalPages: 4 },
    });
  });
});

test("getDevicePage reports failed API responses", async () => {
  await withFetch(async () => jsonResponse({ message: "unavailable" }, false), async () => {
    await assert.rejects(getDevicePage(), /Failed to fetch devices/);
  });
});

test("getDeviceBrands encodes category and returns only brand strings", async () => {
  await withFetch(async (url) => {
    const parsed = new URL(url, "http://localhost");
    assert.equal(parsed.pathname, "/api/devices/brands");
    assert.equal(parsed.searchParams.get("category"), "smart TVs");
    return jsonResponse({ data: ["Acme", null, 4] });
  }, async () => {
    assert.deepEqual(await getDeviceBrands("smart TVs"), ["Acme"]);
  });
});

test("getDevicesInRange collects every page once and retries after a failure", async () => {
  const filters = { category: "phones", maxPrice: 20000 };
  await withFetch(async () => jsonResponse({}, false), async () => {
    await assert.rejects(getDevicesInRange(filters), /Failed to fetch devices/);
  });

  let requests = 0;
  await withFetch(async (url) => {
    requests += 1;
    const page = Number(new URL(url, "http://localhost").searchParams.get("page"));
    return jsonResponse({ data: [{ id: page }], meta: { page, totalPages: 3 } });
  }, async () => {
    assert.deepEqual((await getDevicesInRange(filters)).map(({ id }) => id), [1, 2, 3]);
    await getDevicesInRange(filters);
    assert.equal(requests, 3);
  });
});

test("searchDevices finds a full name when brand and model match separately", async () => {
  const calls = [];
  await withFetch(async (url) => {
    const params = new URL(url, "http://localhost").searchParams;
    calls.push([params.get("brand"), params.get("q"), params.get("limit")]);
    const found = params.get("brand") === "Apple" && params.get("q") === "iPhone 11";
    return jsonResponse({ data: found ? [{ id: 1 }] : [], meta: { page: 1, total: found ? 1 : 0, totalPages: 1 } });
  }, async () => {
    assert.deepEqual((await searchDevices({ q: " Apple  iPhone 11 ", limit: 8 })).data, [{ id: 1 }]);
    assert.deepEqual(calls, [[null, "Apple iPhone 11", "8"], ["Apple", "iPhone 11", "8"]]);
    calls.length = 0;
    await searchDevices({ q: "Nothingness" });
    assert.equal(calls.length, 1);
  });
});

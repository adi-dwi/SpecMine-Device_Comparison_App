import test from "node:test";
import assert from "node:assert/strict";
import { buildDeviceBrandsQuery, buildDeviceCatalogQuery, buildSimilarDevicesQuery, sanitizeDeviceFilters } from "../repositories/deviceQuery.js";

test("sanitizeDeviceFilters applies defaults and a maximum page size", () => {
  assert.deepEqual(sanitizeDeviceFilters({ limit: "999", q: "  Pixel  " }), {
    page: 1,
    limit: 100,
    search: "Pixel",
    category: "",
    brand: "",
    availability: "all",
    minPrice: null,
    maxPrice: null,
    minRam: null,
    minStorage: null,
    minBattery: null,
    minYear: null,
    sort: "relevance",
  });
});

test("sanitizeDeviceFilters rejects invalid pagination, filter, and sort values", () => {
  assert.throws(() => sanitizeDeviceFilters({ page: "0" }), /positive integers/);
  assert.throws(() => sanitizeDeviceFilters({ maxPrice: "-1" }), /non-negative number/);
  assert.throws(() => sanitizeDeviceFilters({ sort: "brand desc; DROP TABLE devices" }), /Unsupported sort/);
});

test("sanitizeDeviceFilters caps the database offset based on page size", () => {
  const filters = sanitizeDeviceFilters({ page: "999999", limit: "100" });
  assert.equal(filters.page, 1001);
  assert.equal((filters.page - 1) * filters.limit, 100_000);
});

test("buildDeviceCatalogQuery parameterizes catalog filters", () => {
  const query = buildDeviceCatalogQuery(sanitizeDeviceFilters({
    q: "Galaxy",
    category: "phone",
    brand: "Samsung",
    page: "2",
    limit: "20",
  }));

  assert.match(query.dataSql, /brand \|\| ' ' \|\| model\) ILIKE \$1/);
  assert.match(query.dataSql, /COALESCE\(category, payload->>'category'\) ILIKE ANY\(\$2::text\[\]\)/);
  assert.match(query.dataSql, /LIMIT \$4 OFFSET \$5/);
  assert.deepEqual(query.params, ["%Galaxy%", ["phones", "phone", "smartphone", "smartphones", "mobile", "mobiles", "cellphone"], "Samsung", 20, 20]);
  assert.deepEqual(query.filterParams, ["%Galaxy%", ["phones", "phone", "smartphone", "smartphones", "mobile", "mobiles", "cellphone"], "Samsung"]);
});

test("buildDeviceCatalogQuery parameterizes specification filters and uses a fixed sort allowlist", () => {
  const filters = sanitizeDeviceFilters({ category: "phones", availability: "available", maxPrice: "80000", minRam: "8", sort: "price_asc" });
  const query = buildDeviceCatalogQuery(filters);
  assert.match(query.dataSql, /price ASC NULLS LAST/);
  assert.match(query.dataSql, /available, LOWER\(payload->>'available'\)/);
  assert.match(query.dataSql, /substring\(UPPER\(COALESCE\(ram, payload->>'ram'\)\)/);
  assert.deepEqual(query.params.slice(-4), [true, 8, 24, 0]);
});

test("buildDeviceBrandsQuery includes uncategorized phone records", () => {
  const query = buildDeviceBrandsQuery("phones");
  assert.match(query.sql, /COALESCE\(category, payload->>'category'\) IS NULL/);
  assert.deepEqual(query.params, [["phones", "phone", "smartphone", "smartphones", "mobile", "mobiles", "cellphone"]]);
});

test("buildDeviceCatalogQuery parameterizes price floor, storage, battery, and year filters", () => {
  const query = buildDeviceCatalogQuery(sanitizeDeviceFilters({ minPrice: "20000", minStorage: "256", minBattery: "5000", minYear: "2023" }));
  assert.match(query.dataSql, /price >= \$1/);
  assert.match(query.dataSql, /\* 1024/);
  assert.match(query.dataSql, /MAH'\)::numeric >= \$3/);
  assert.deepEqual(query.filterParams, [20000, 256, 5000, 2023]);
  assert.throws(() => sanitizeDeviceFilters({ minYear: "recent" }), /non-negative number/);
});

test("buildSimilarDevicesQuery keeps device values out of the SQL text", () => {
  const query = buildSimilarDevicesQuery({
    id: "phone-1", category: "phones", brand: "O'Neil", model: "One", price: 50000, ram: "8 GB", display: "6.7 inches", launchedYear: "2024",
  }, 4);
  assert.doesNotMatch(query.sql, /O'Neil/);
  assert.deepEqual(query.params.slice(-5), [50000, 8, 6.7, 2024, 4]);
});

test("buildSimilarDevicesQuery copes with missing price, RAM, screen, year, and category", () => {
  const query = buildSimilarDevicesQuery({ id: "x", brand: "A", model: "B", ram: "N/A" }, 4);
  assert.equal(query.params.length, 5);
  assert.ok(query.params[1].includes("phones"));
});

test("a search matches the whole phrase or every word in any order", () => {
  const query = buildDeviceCatalogQuery(sanitizeDeviceFilters({ q: "nord  3 100%_" }));
  assert.match(query.dataSql, /ILIKE \$1 OR \(.+ILIKE \$2 AND .+ ~ \$3 AND .+ILIKE \$4\)/);
  assert.deepEqual(query.filterParams, ["%nord 3 100\\%\\_%", "%nord%", "(^|[^0-9])3([^0-9]|$)", "%100\\%\\_%"]);
});

test("sanitizeDeviceFilters drops characters the database can't store", () => {
  const filters = sanitizeDeviceFilters({ q: "Pix\0el", brand: "\0", category: "phones\0" });
  assert.deepEqual([filters.search, filters.brand, filters.category], ["Pixel", "", "phones"]);
});

test("buildDeviceBrandsQuery lists a brand once however it is capitalised", () => {
  assert.match(buildDeviceBrandsQuery().sql, /GROUP BY LOWER\(brand\)/);
  assert.match(buildDeviceBrandsQuery("phones").sql, /GROUP BY LOWER\(brand\)/);
});

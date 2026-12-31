import assert from "node:assert/strict";
import test from "node:test";
import {
  formatPrice, getBatteryMah, getDeviceName, getNameAmong, getPlatform, getScreenInches, getStorageGb, isRecorded, uniqueModels,
} from "./deviceSpecs.js";

test("reads numbers from the formats used in the catalog", () => {
  assert.equal(getBatteryMah({ battery: "5,000mAh" }), 5000);
  assert.equal(getBatteryMah({ battery: "30 Hours" }), null);
  assert.equal(getStorageGb({ storage: "1 TB" }), 1024);
  assert.equal(getStorageGb({ storage: "Not specified" }), null);
  assert.equal(getScreenInches({ display: '6.78" AMOLED' }), 6.78);
  assert.equal(getScreenInches({ display: "6.7 inches (main), 2.7 inches (external)" }), 6.7);
});

test("treats placeholder text as missing", () => {
  for (const value of ["Not specified", "N/A", "", null, undefined]) assert.equal(isRecorded(value), false);
  assert.equal(isRecorded(false), true);
  assert.equal(isRecorded("120Hz"), true);
});

test("doesn't repeat a brand the model name already has", () => {
  assert.equal(getDeviceName({ brand: "OnePlus", model: "OnePlus 12" }), "OnePlus 12");
  assert.equal(getDeviceName({ brand: "Xiaomi", model: "14" }), "Xiaomi 14");
  assert.equal(getDeviceName({ model: "Pad 2" }), "Pad 2");
});

test("adds the version only when two devices share a name", () => {
  const small = { id: "a", brand: "Apple", model: "iPhone 16", ram: "6GB", storage: "128 GB" };
  const large = { ...small, id: "b", storage: "256 GB" };
  const other = { id: "c", brand: "Google", model: "Pixel 8", ram: "8GB", storage: "128 GB" };
  assert.equal(getNameAmong(large, [small, large]), "Apple iPhone 16 (6GB, 256 GB)");
  assert.equal(getNameAmong(other, [small, other]), "Google Pixel 8");
});

test("keeps the first version of each model", () => {
  const devices = [{ id: "a", brand: "POCO", model: "X3" }, { id: "b", brand: "Poco", model: "X3" }, { id: "c", brand: "Poco", model: "F5" }];
  assert.deepEqual(uniqueModels(devices).map((device) => device.id), ["a", "c"]);
});

test("formats prices and platforms", () => {
  assert.equal(formatPrice(124999), "Rs 1,24,999");
  assert.equal(formatPrice(null), "Price not recorded");
  assert.equal(getPlatform({ os: "iPadOS" }), "apple");
  assert.equal(getPlatform({ os: "OxygenOS 13" }), "android");
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CHECKED_CHIP_PHONES } from "../content/checkedChipPhones.js";
import { getChipClass } from "./chipClass.js";
import { getDeviceName, getLaunchYear, getPrice } from "./deviceSpecs.js";

const classOf = (processor) => getChipClass({ processor });

test("the same chip gets one class however it is written", () => {
  assert.equal(classOf("MediaTek Dimensity 8300-Ultra"), 4);
  assert.equal(classOf("Qualcomm Snapdragon 7 Plus Gen 3"), classOf("Snapdragon 7+ Gen 3"));
  assert.equal(classOf("MediaTek Helio G99 Ultimate"), classOf("Helio G99"));
});

test("classes follow the cores, not the series number", () => {
  assert.ok(classOf("Snapdragon 4 Gen 2") > classOf("Qualcomm Snapdragon 6s Gen 1"));
  assert.ok(classOf("Exynos 1380") > classOf("Exynos 1330"));
});

test("unknown and missing chips have no class", () => {
  for (const processor of ["Snapdragon 9999", "Snapdragon 7 Gen 1", "Not specified", null]) assert.equal(classOf(processor), null);
});

test("every checked phone is in the catalog, in range, with a known chip", () => {
  const catalog = JSON.parse(readFileSync(new URL("../../../backend/data/db.json", import.meta.url), "utf8"));
  const phones = (Array.isArray(catalog) ? catalog : catalog.devices).filter(({ category }) => category === "phones");
  assert.equal(new Set(CHECKED_CHIP_PHONES).size, CHECKED_CHIP_PHONES.length);
  for (const name of CHECKED_CHIP_PHONES) {
    const versions = phones.filter((device) => getDeviceName(device).toLowerCase() === name.toLowerCase());
    assert.ok(versions.some((device) => getPrice(device) <= 30000 && getLaunchYear(device) >= 2023), name);
    assert.ok(versions.every((device) => getChipClass(device) !== null), `${name}: ${versions[0]?.processor}`);
  }
});

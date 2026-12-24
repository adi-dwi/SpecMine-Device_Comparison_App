import test from "node:test";
import assert from "node:assert/strict";
import { getSpecLeads, isSameAcrossDevices } from "./compareSummary.js";
import { getBestIndices } from "./getBestIndices.js";

test("matching rows ignore spacing, separators, and shared missing values", () => {
  const devices = [
    { battery: "5,000mAh", ram: "8GB", charging: "Not specified" },
    { battery: "5000 mAh", ram: "12 GB", charging: null },
  ];
  assert.equal(isSameAcrossDevices(devices, "Battery"), true);
  assert.equal(isSameAcrossDevices(devices, "Charging"), true);
  assert.equal(isSameAcrossDevices(devices, "RAM"), false);
});

test("spec leads skip ties, one-sided values, and processor estimates", () => {
  const devices = [
    { ram: "8GB", storage: "128 GB", price: 20000, refreshRate: "120Hz", processor: "Snapdragon 8 Gen 2" },
    { ram: "8GB", storage: "1 TB", price: 30000, refreshRate: "Not specified", processor: "Snapdragon 695" },
  ];
  assert.deepEqual(getSpecLeads(devices, ["RAM", "Storage", "Price", "RefreshRate", "Processor"]), [1, 1]);
});

test("best values cover weight, launch year, and both cameras", () => {
  assert.deepEqual(getBestIndices("Weight", ["174g", "238g"]), [0]);
  assert.deepEqual(getBestIndices("LaunchYear", ["2023", "2024"]), [1]);
  assert.deepEqual(getBestIndices("FrontCamera", ["12MP", "32MP"]), [1]);
  assert.deepEqual(getBestIndices("BackCamera", ["50MP + 8MP", "48MP"]), [0]);
});

test("newer Snapdragon names rank above older mid-range chips", () => {
  assert.deepEqual(getBestIndices("Processor", ["Snapdragon 8 Gen 2", "Snapdragon 778G"]), [0]);
  assert.deepEqual(getBestIndices("Processor", ["Snapdragon 8 Gen 3", "Snapdragon 8 Elite"]), [1]);
  assert.deepEqual(getBestIndices("Processor", ["Snapdragon 7s Gen 2", "Snapdragon 7 Gen 2"]), [1]);
  assert.deepEqual(getBestIndices("Processor", ["Snapdragon 8 Gen 1", "Qualcomm Snapdragon 8+ Gen 1"]), [1]);
  assert.deepEqual(getBestIndices("Processor", ["Snapdragon 6s 4G Gen 1", "Snapdragon 662"]), [0]);
  assert.deepEqual(getBestIndices("Processor", ["MediaTek Helio A22", "Snapdragon 8 Gen 2"]), [1]);
  assert.deepEqual(getBestIndices("Processor", ["A15 Bionic", "A17 Pro"]), [1]);
});

test("battery values in different units are not ranked", () => {
  assert.deepEqual(getBestIndices("Battery", ["46 mAh (buds)", "6 Hours (buds)"]), []);
  assert.deepEqual(getBestIndices("Battery", ["30 Hours", "60 Hours"]), [1]);
});

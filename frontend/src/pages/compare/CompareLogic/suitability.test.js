import test from "node:test";
import assert from "node:assert/strict";
import { getSuitability } from "./suitability.js";

const labels = ({ reasons }) => reasons.map((list) => list.map(({ label }) => label));
const phone = (extra) => ({ brand: "Vivo", model: "A", price: 20000, battery: "5,000mAh", ram: "8GB", storage: "128 GB", os: "Android", ...extra });

test("each device gets the reasons it wins on, and small gaps don't count", () => {
  const result = getSuitability([
    phone({ display: "6.7 inches", mobileWeight: "190g" }),
    phone({ model: "B", price: 25000, battery: "5,100mAh", ram: "12GB", display: "6.5 inches", mobileWeight: "188g" }),
  ], "phones");
  assert.deepEqual(labels(result), [["Cheaper", "Bigger screen"], ["More RAM", "Smaller screen"]]);
  assert.equal(result.reasons[0][0].detail, "Rs 20,000 against Rs 25,000");
  assert.deepEqual(result.alike, ["battery", "storage", "weight"]);
});

test("a spec missing on one device is never used as a reason", () => {
  const result = getSuitability([phone({ refreshRate: "120Hz" }), phone({ model: "B", battery: "Not specified", charging: "33W" })], "phones");
  assert.deepEqual(labels(result), [[], []]);
  assert.equal(result.alike.includes("battery"), false);
  assert.deepEqual(result.unknown, ["refresh rate", "charging speed"]);
});

test("with three devices only a clear leader is named", () => {
  const result = getSuitability([phone(), phone({ model: "B", ram: "12GB" }), phone({ model: "C", ram: "12GB", storage: "1 TB" })], "phones");
  assert.deepEqual(labels(result), [[], [], ["Most storage"]]);
  assert.equal(result.reasons[2][0].detail, "1TB, next is 128GB");
  // The first has less RAM than the other two, so RAM is neither a reason nor alike.
  assert.equal(result.alike.includes("RAM"), false);
  assert.deepEqual(result.alike, ["price", "battery"]);
});

test("different systems give each side a reason, and versions of one model are noticed", () => {
  const mixed = getSuitability([phone(), phone({ brand: "Apple", model: "B", os: "iOS 17" })], "phones");
  assert.deepEqual(labels(mixed), [["Runs Android"], ["Runs Apple's system"]]);
  assert.equal(mixed.isOneModel, false);
  assert.equal(getSuitability([phone(), phone({ ram: "12GB" })], "phones").isOneModel, true);
});

test("battery sizes of earbuds and laptops are not compared", () => {
  const result = getSuitability([{ price: 100, battery: "46 mAh (buds)" }, { price: 100, battery: "53 mAh (buds)" }], "earbuds");
  assert.deepEqual(labels(result), [[], []]);
  assert.deepEqual(result.unknown, []);
});

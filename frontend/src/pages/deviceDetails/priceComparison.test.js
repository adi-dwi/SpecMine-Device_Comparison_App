import assert from "node:assert/strict";
import test from "node:test";
import { getBuyerChecks, getPriceBand, getPriceStanding } from "./priceComparison.js";

const phone = (id, overrides) => ({
  id, brand: "Brand", model: id, price: 20000, battery: "5000mAh", display: "6.5 inches", ram: "8GB", storage: "128 GB", ...overrides,
});
const peers = Array.from({ length: 10 }, (_, index) => phone(`peer-${index}`, { battery: `${4000 + index * 100}mAh` }));

test("places a device among models at a similar price", () => {
  const standing = getPriceStanding(phone("me", { battery: "4,850mAh", ram: "4GB" }), peers);
  assert.equal(standing.peerCount, 10);
  const row = (key) => standing.rows.find((item) => item.key === key);
  assert.equal(row("battery").summary, "Bigger than 90% of 10 models");
  assert.equal(row("battery").verdict, "strong");
  assert.equal(row("ram").summary, "Less than 100% of 10 models");
  assert.equal(row("ram").verdict, "weak");
  assert.equal(row("storage").summary, "Same as the other 10 models");
  assert.equal(row("weight"), undefined);
});

test("counts a model once and leaves out versions of the same device", () => {
  const versions = [phone("v1", { model: "me" }), ...peers, phone("copy", { model: "peer-0", price: 23000 })];
  assert.equal(getPriceStanding(phone("me"), versions).peerCount, 10);
});

test("says nothing when there are too few peers or no price", () => {
  assert.equal(getPriceStanding(phone("me"), peers.slice(0, 5)), null);
  assert.equal(getPriceStanding(phone("me", { price: null }), peers), null);
  assert.equal(getPriceBand({ price: null }), null);
});

test("lists what the catalog can't answer", () => {
  const titles = (device) => getBuyerChecks(device, "phones", 2026).map(({ title }) => title);
  assert.deepEqual(titles({ launchedYear: "2021", refreshRate: "Not specified", charging: "25W" }), ["Software updates", "Refresh rate", "Today's price"]);
  assert.deepEqual(titles({ launchedYear: "2025", refreshRate: "120Hz", charging: "25W" }), ["Today's price"]);
});

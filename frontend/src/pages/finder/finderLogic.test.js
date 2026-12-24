import assert from "node:assert/strict";
import test from "node:test";
import { buildFinderPath, rankDevices, readFinderParams, toggleNeed } from "./finderLogic.js";

const phone = (id, overrides) => ({
  id, brand: "Brand", model: id, price: 20000, battery: "5000mAh", display: "6.5 inches", ram: "8GB",
  storage: "128 GB", processor: "Snapdragon 778G", os: "Android", launchedYear: "2023", ...overrides,
});
const order = (devices, options) => rankDevices(devices, options).results.map(({ device }) => device.id);

test("ranks by the chosen need", () => {
  const devices = [phone("small", { battery: "4000mAh" }), phone("large", { battery: "6,000mAh" }), phone("middle")];
  assert.deepEqual(order(devices, { needs: ["battery"] }), ["large", "middle", "small"]);
});

test("puts low values first for weight, and never rewards a missing value", () => {
  const devices = [phone("unknown"), phone("heavy", { mobileWeight: "220g" }), phone("light", { mobileWeight: "160g" })];
  const { results } = rankDevices(devices, { needs: ["light"] });
  assert.equal(results[0].device.id, "light");
  const unknown = results.find(({ device }) => device.id === "unknown");
  assert.deepEqual(unknown.gaps, ["Lightweight"]);
  assert.equal(unknown.score, 0);
});

test("shows each model once, in its best matching version", () => {
  const devices = [phone("a", { model: "X", storage: "128 GB" }), phone("b", { model: "X", storage: "512 GB" }), phone("c")];
  assert.deepEqual(order(devices, { needs: ["storage"] }), ["b", "c"]);
});

test("speed ranks by chip class and leaves out phones whose chip wasn't checked", () => {
  const devices = [
    phone("mid", { brand: "POCO", model: "X5", processor: "Snapdragon 695" }),
    phone("fast", { brand: "POCO", model: "X6 Pro", processor: "MediaTek Dimensity 8300-Ultra" }),
    phone("unchecked", { model: "Nobody Checked", processor: "Snapdragon 7+ Gen 2" }),
    phone("too-expensive", { brand: "Vivo", model: "V27", processor: "MediaTek Dimensity 7200", price: 32999 }),
  ];
  const { results, leftOutCount } = rankDevices(devices, { needs: ["speed"] });
  assert.deepEqual(results.map(({ device }) => device.id), ["fast", "mid"]);
  assert.equal(results[0].reasons[0].text, "High-end chip: MediaTek Dimensity 8300-Ultra");
  assert.equal(leftOutCount, 2);
  assert.equal(rankDevices(devices, { needs: ["battery"] }).leftOutCount, 0);
});

test("speed is only offered for phones", () => {
  assert.deepEqual(readFinderParams(new URLSearchParams("category=tablets&needs=speed,battery")).needs, ["battery"]);
  assert.deepEqual(readFinderParams(new URLSearchParams("category=phones&needs=speed,battery")).needs, ["speed", "battery"]);
});

test("filters by platform", () => {
  const devices = [phone("android"), phone("iphone", { os: "iOS" })];
  assert.deepEqual(order(devices, { needs: [], platform: "apple" }), ["iphone"]);
});

test("limits needs and swaps opposite ones", () => {
  assert.deepEqual(toggleNeed(["screen"], "compact"), ["compact"]);
  assert.deepEqual(toggleNeed(["battery", "ram", "light"], "storage"), ["battery", "ram", "light"]);
  assert.deepEqual(toggleNeed(["battery"], "battery"), []);
});

test("round-trips finder links and ignores bad values", () => {
  const choice = { category: "tablets", budget: 40000, from: 2023, platform: "android", needs: ["battery", "screen"] };
  assert.deepEqual(readFinderParams(new URLSearchParams(buildFinderPath(choice).split("?")[1])), choice);
  assert.deepEqual(readFinderParams(new URLSearchParams("category=cars&budget=-4&from=1&needs=magic")), {
    category: "phones", budget: null, from: null, platform: "any", needs: [],
  });
});

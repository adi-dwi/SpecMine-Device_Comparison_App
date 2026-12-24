import test from "node:test";
import assert from "node:assert/strict";
import { buildMatchups } from "./matchups.js";

const device = (id, brand, price, launchedYear = "2024") => ({ id, brand, model: `Model ${id}`, price, launchedYear });

test("pairs come from different brands at about the same price", () => {
  const matchups = buildMatchups([
    device("a", "Vivo", 15000), device("b", "Vivo", 15100), device("c", "Oppo", 15500), device("d", "Realme", 22000), device("e", "Apple", 90000),
  ], "phones");
  assert.deepEqual(matchups.map(({ devices, reason }) => [devices.map(({ id }) => id), reason]), [[["a", "c"], "Both around Rs 15,000"]]);
});

test("a device is used once and brands take turns", () => {
  const matchups = buildMatchups([
    device("a", "Vivo", 17000), device("b", "Oppo", 17200), device("c", "Vivo", 20000), device("d", "Oppo", 20000),
    device("e", "Realme", 20100), device("f", "Honor", 20100),
  ], "phones");
  assert.deepEqual(matchups.map(({ devices }) => devices.map(({ id }) => id)), [["a", "b"], ["e", "f"]]);
});

test("small categories pair neighbours in price and skip big gaps", () => {
  const matchups = buildMatchups([device("a", "Nothing", 7999), device("b", "Samsung", 19999), device("c", "Apple", 24900)], "earbuds");
  assert.deepEqual(matchups.map(({ devices, reason }) => [devices.map(({ id }) => id), reason]), [[["b", "c"], "Rs 4,901 apart"]]);
});

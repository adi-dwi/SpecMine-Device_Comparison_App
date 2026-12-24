import test from "node:test";
import assert from "node:assert/strict";
import { getBrandModels, getStandouts, isInPriceGroup, PRICE_GROUPS, sortModels } from "./brandLogic.js";

const phone = (id, model, price, launchedYear, extra = {}) => ({ id, brand: "Vivo", model, price, launchedYear, ...extra });

test("each model appears once at its cheapest version, newest first", () => {
  const models = getBrandModels([
    phone("a", "V30", 38000, "2024"), phone("b", "V30", 34000, "2024"), phone("c", "Y20", 12000, "2020"), phone("d", "X100", 64000, "2024"),
  ]);
  assert.deepEqual(models.map(({ id }) => id), ["d", "b", "c"]);
  assert.deepEqual(sortModels(models, "price_asc").map(({ id }) => id), ["c", "b", "d"]);
});

test("models without a price sort last and fit no price group", () => {
  const models = getBrandModels([phone("a", "V30", null, "2024"), phone("b", "V29", 30000, "2023")]);
  for (const sort of ["price_asc", "price_desc"]) assert.equal(sortModels(models, sort).at(-1).id, "a");
  assert.equal(PRICE_GROUPS.some((group) => isInPriceGroup(models[0], group)), false);
  assert.deepEqual(PRICE_GROUPS.filter((group) => isInPriceGroup(models[1], group)).map(({ key }) => key), ["30000-60000"]);
});

test("standouts ignore old models and specs that are barely recorded", () => {
  const models = getBrandModels([
    phone("old", "Y1", 5000, "2018", { battery: "9,000mAh" }),
    phone("a", "Y2", 10000, "2024", { battery: "5,000mAh", mobileWeight: "190g" }),
    phone("b", "Y3", 12000, "2023", { battery: "6,000mAh" }),
    phone("c", "Y4", 14000, "2022", { battery: "4,500mAh" }),
    phone("d", "Y5", 16000, "2024", { battery: "5,500mAh" }),
  ]);
  const standouts = getStandouts(models);
  assert.equal(standouts.since, 2022);
  assert.deepEqual(standouts.items.map(({ key, device }) => [key, device.id]), [["price", "a"], ["battery", "b"]]);
  assert.equal(getStandouts(models.slice(0, 3)), null);
});

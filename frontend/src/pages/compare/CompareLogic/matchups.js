import { formatPrice, getLaunchYear, getPrice, uniqueModels } from "../../../utils/deviceSpecs.js";

const PRICE_POINTS = {
  phones: [15000, 20000, 30000, 45000, 65000, 90000],
  tablets: [15000, 25000, 35000, 50000, 70000, 100000],
};
// Only recent models are worth suggesting where there are plenty to choose from.
export const MATCHUP_FROM_YEAR = { phones: 2024, tablets: 2023 };

const POINT_RANGE = 0.15;
const PAIR_RANGE = 0.1;
const SMALL_CATALOG_RANGE = 0.5;

const sameBrand = (first, second) => String(first.brand).toLowerCase() === String(second.brand).toLowerCase();

const pairBySimilarPrice = (devices) => {
  const sorted = [...devices].sort((first, second) => getPrice(first) - getPrice(second));
  const pairs = [];
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const [first, second] = [sorted[index], sorted[index + 1]];
    const difference = getPrice(second) - getPrice(first);
    if (sameBrand(first, second) || difference > getPrice(first) * SMALL_CATALOG_RANGE) continue;
    pairs.push({ devices: [first, second], reason: difference === 0 ? "Same price" : `${formatPrice(difference)} apart` });
  }
  return pairs;
};

/** Pairs from different brands at about the same price, one for each price point. */
export const buildMatchups = (devices, sectionKey, limit = 6) => {
  const models = uniqueModels(devices.filter((device) => getPrice(device) !== null));
  const points = PRICE_POINTS[sectionKey];
  if (!points) return pairBySimilarPrice(models).slice(0, limit);

  const usedIds = new Set();
  const brandUses = new Map();
  const countUses = (device) => brandUses.get(String(device.brand).toLowerCase()) ?? 0;

  return points.flatMap((point) => {
    const distance = (device) => Math.abs(getPrice(device) - point);
    // Brands shown least so far first, then the newest, then the closest in price.
    const candidates = models
      .filter((device) => !usedIds.has(device.id) && distance(device) <= point * POINT_RANGE)
      .sort((first, second) =>
        countUses(first) - countUses(second)
        || (getLaunchYear(second) ?? 0) - (getLaunchYear(first) ?? 0)
        || distance(first) - distance(second)
        || String(first.id).localeCompare(String(second.id)));

    for (const first of candidates) {
      const second = candidates.find((device) =>
        !sameBrand(device, first) && Math.abs(getPrice(device) - getPrice(first)) <= getPrice(first) * PAIR_RANGE);
      if (!second) continue;
      for (const device of [first, second]) {
        usedIds.add(device.id);
        brandUses.set(String(device.brand).toLowerCase(), countUses(device) + 1);
      }
      return [{ devices: [first, second], reason: `Both around ${formatPrice(point)}` }];
    }
    return [];
  }).slice(0, limit);
};

import {
  formatPrice, getBatteryMah, getLaunchYear, getPrice, getScreenInches, getWeightGrams, uniqueModels,
} from "../../utils/deviceSpecs.js";

export const PRICE_GROUPS = [
  { key: "under-15000", label: "Under Rs 15,000", min: 0, max: 15000 },
  { key: "15000-30000", label: "Rs 15,000 to 30,000", min: 15000, max: 30000 },
  { key: "30000-60000", label: "Rs 30,000 to 60,000", min: 30000, max: 60000 },
  { key: "over-60000", label: "Rs 60,000 and up", min: 60000, max: Infinity },
];

export const BRAND_SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "price_asc", label: "Price: low to high" },
  { key: "price_desc", label: "Price: high to low" },
];

const RECENT_YEARS = 3;

const STANDOUTS = [
  { key: "price", label: "Lowest price", read: getPrice, lowerIsBetter: true, describe: (device) => formatPrice(device.price) },
  { key: "battery", label: "Biggest battery", read: getBatteryMah, describe: (device) => `${getBatteryMah(device).toLocaleString("en-IN")}mAh` },
  { key: "weight", label: "Lightest", read: getWeightGrams, lowerIsBetter: true, describe: (device) => `${getWeightGrams(device)}g` },
  { key: "screen", label: "Biggest screen", read: getScreenInches, describe: (device) => `${getScreenInches(device)} inches` },
];

const compareWithMissingLast = (first, second, lowerIsBetter) => {
  if (first === second) return 0;
  if (first === null) return 1;
  if (second === null) return -1;
  return lowerIsBetter ? first - second : second - first;
};

const byNewest = (first, second) =>
  compareWithMissingLast(getLaunchYear(first), getLaunchYear(second), false)
  || compareWithMissingLast(getPrice(first), getPrice(second), false)
  || String(first.id).localeCompare(String(second.id));

/** One entry per model, shown at its cheapest version. */
export const getBrandModels = (devices) =>
  uniqueModels([...devices].sort((first, second) => compareWithMissingLast(getPrice(first), getPrice(second), true)))
    .sort(byNewest);

export const sortModels = (models, sort) => {
  if (sort === "newest") return models;
  return [...models].sort((first, second) => compareWithMissingLast(getPrice(first), getPrice(second), sort === "price_asc"));
};

export const isInPriceGroup = (device, group) => {
  const price = getPrice(device);
  return price !== null && price >= group.min && price < group.max;
};

/** The brand's recent models that lead on one thing. Needs a few models to mean anything. */
export const getStandouts = (models) => {
  const years = models.map(getLaunchYear).filter((year) => year !== null);
  if (years.length === 0) return null;
  const since = Math.max(...years) - RECENT_YEARS + 1;
  const recent = models.filter((device) => getLaunchYear(device) >= since);
  if (recent.length < 4) return null;

  const items = STANDOUTS.flatMap(({ key, label, read, lowerIsBetter, describe }) => {
    const ranked = recent
      .filter((device) => read(device) !== null)
      .sort((first, second) => compareWithMissingLast(read(first), read(second), lowerIsBetter) || byNewest(first, second));
    if (ranked.length < 4) return [];
    return [{ key, label, device: ranked[0], detail: describe(ranked[0]) }];
  });
  return items.length ? { since, items } : null;
};

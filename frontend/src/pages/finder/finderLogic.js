import {
  formatPrice, getBatteryMah, getLaunchYear, getPlatform, getPrice, getRamGb,
  getScreenInches, getStorageGb, getWeightGrams, uniqueModels,
} from "../../utils/deviceSpecs.js";

export const FINDER_CATEGORIES = [
  { key: "phones", label: "Phone", plural: "phones" },
  { key: "tablets", label: "Tablet", plural: "tablets" },
];

export const FINDER_BUDGETS = {
  phones: [10000, 15000, 20000, 30000, 50000, 80000, 150000],
  tablets: [15000, 25000, 40000, 60000, 100000, 150000],
};

export const FINDER_YEARS = [2025, 2024, 2023, 2022, 2020];
export const MAX_NEEDS = 3;

export const NEEDS = [
  {
    key: "battery",
    label: "Long battery life",
    read: getBatteryMah,
    describe: (device) => `${getBatteryMah(device).toLocaleString("en-IN")}mAh battery`,
  },
  {
    key: "ram",
    label: "Keeps many apps open",
    read: getRamGb,
    describe: (device) => `${getRamGb(device)}GB RAM`,
  },
  {
    key: "screen",
    label: "Big screen",
    read: getScreenInches,
    describe: (device) => `${getScreenInches(device)}-inch screen`,
  },
  {
    key: "compact",
    label: "Small and easy to hold",
    lowerIsBetter: true,
    read: getScreenInches,
    describe: (device) => `Compact ${getScreenInches(device)}-inch screen`,
  },
  {
    key: "light",
    label: "Lightweight",
    lowerIsBetter: true,
    read: getWeightGrams,
    describe: (device) => `Weighs ${getWeightGrams(device)}g`,
  },
  {
    key: "storage",
    label: "Lots of storage",
    read: getStorageGb,
    describe: (device) => {
      const gb = getStorageGb(device);
      return `${gb >= 1024 ? `${gb / 1024}TB` : `${gb}GB`} storage`;
    },
  },
  {
    key: "price",
    label: "Lowest price",
    lowerIsBetter: true,
    read: getPrice,
    describe: (device) => `Listed at ${formatPrice(device.price)}`,
  },
];

const CONFLICTS = { screen: "compact", compact: "screen" };
const needByKey = new Map(NEEDS.map((need) => [need.key, need]));

export const toggleNeed = (needs, key) => {
  if (needs.includes(key)) return needs.filter((item) => item !== key);
  const kept = needs.filter((item) => item !== CONFLICTS[key]);
  return kept.length >= MAX_NEEDS ? kept : [...kept, key];
};

export const readFinderParams = (searchParams) => {
  const category = FINDER_CATEGORIES.some((item) => item.key === searchParams.get("category"))
    ? searchParams.get("category")
    : "phones";
  const budget = Number(searchParams.get("budget"));
  const year = Number(searchParams.get("from"));
  const platform = searchParams.get("platform");
  const needs = (searchParams.get("needs") || "")
    .split(",")
    .filter((key) => needByKey.has(key))
    .reduce((list, key) => (list.includes(key) ? list : toggleNeed(list, key)), []);

  return {
    category,
    budget: Number.isFinite(budget) && budget > 0 ? Math.round(budget) : null,
    from: FINDER_YEARS.includes(year) ? year : null,
    platform: ["android", "apple"].includes(platform) ? platform : "any",
    needs,
  };
};

export const buildFinderPath = ({ category = "phones", budget, from, platform, needs = [] }) => {
  const params = new URLSearchParams({ category });
  if (budget) params.set("budget", String(budget));
  if (from) params.set("from", String(from));
  if (platform && platform !== "any") params.set("platform", platform);
  if (needs.length) params.set("needs", needs.join(","));
  return `/finder?${params}`;
};

/** Share of the other values this one beats, from 0 to 1. Ties count as half. */
const getStanding = (value, values, lowerIsBetter) => {
  if (values.length < 2) return 1;
  let beaten = 0;
  let tied = -1;
  for (const other of values) {
    if (other === value) tied += 1;
    else if (lowerIsBetter ? other > value : other < value) beaten += 1;
  }
  return (beaten + tied / 2) / (values.length - 1);
};

/**
 * Rank devices by how they stand against the others on each chosen need. A device
 * with no recorded value for a need gets nothing for it, so it never wins by
 * having a gap in its data.
 */
export const rankDevices = (devices, { needs, platform = "any" }) => {
  const candidates = devices.filter((device) =>
    getPrice(device) !== null && (platform === "any" || getPlatform(device) === platform)
  );
  const chosen = needs.map((key) => needByKey.get(key));
  const valuesByNeed = chosen.map((need) => candidates.map(need.read).filter((value) => value !== null));

  const ranked = candidates.map((device) => {
    const reasons = [];
    const gaps = [];
    let total = 0;

    chosen.forEach((need, index) => {
      const value = need.read(device);
      if (value === null) {
        gaps.push(need.label);
        return;
      }
      const standing = getStanding(value, valuesByNeed[index], need.lowerIsBetter);
      total += standing;
      reasons.push({ key: need.key, text: need.describe(device), standing });
    });

    return { device, reasons, gaps, score: chosen.length ? total / chosen.length : 0 };
  });

  ranked.sort((first, second) =>
    second.score - first.score
    || (getLaunchYear(second.device) ?? 0) - (getLaunchYear(first.device) ?? 0)
    || getPrice(first.device) - getPrice(second.device)
    || String(first.device.id).localeCompare(String(second.device.id))
  );

  const byDevice = new Map(ranked.map((entry) => [entry.device, entry]));
  const results = uniqueModels(ranked.map((entry) => entry.device)).map((device) => byDevice.get(device));
  return { results, modelCount: results.length };
};

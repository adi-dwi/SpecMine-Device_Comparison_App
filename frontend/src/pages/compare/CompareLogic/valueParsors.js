const PLACEHOLDER_VALUES = new Set(["—", "â€”", "", "n/a", "na", "not specified", "null", "undefined"]);

const isMissingValue = (value) => {
  if (value === null || value === undefined) return true;
  if (typeof value !== "string") return false;
  return PLACEHOLDER_VALUES.has(value.trim().toLowerCase());
};

const toNumber = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;

  const cleaned = value.replace(/,/g, "").trim();
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
};

const parseStorageToGb = (value) => {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return null;

  const num = toNumber(value);
  if (num === null) return null;

  if (/tb/i.test(value)) return num * 1024;
  return num;
};

// Newer Snapdragon chips are named "8 Gen 2" or "8 Elite" instead of "888".
// Map them onto the older three-digit scale so the two can be ranked together.
const SNAPDRAGON_TIER_BASE = { 8: 900, 7: 780, 6: 700, 4: 480 };

const getSnapdragonModel = (lower) => {
  const elite = lower.match(/snapdragon\s*(\d)\s*elite/);
  if (elite) return SNAPDRAGON_TIER_BASE[elite[1]] + 60;

  const gen = lower.match(/snapdragon\s*(\d)\s*(s|\+|plus)?\s*(?:[45]g\s*)?gen\s*(\d+)/);
  if (gen && SNAPDRAGON_TIER_BASE[gen[1]]) {
    const variant = gen[2] === "s" ? -5 : gen[2] ? 5 : 0;
    return SNAPDRAGON_TIER_BASE[gen[1]] + Number(gen[3]) * 10 + variant;
  }

  return Number((lower.match(/snapdragon\s*(\d+)/) || [])[1] || 0);
};

const parseProcessorScore = (value) => {
  if (typeof value !== "string") return null;

  const lower = value.toLowerCase();
  const allNumbers = lower.match(/\d+/g)?.map(Number) || [];
  const maxNumber = allNumbers.length ? Math.max(...allNumbers) : 0;

  if (/^(apple\s+)?a\d+/i.test(value.trim())) {
    const appleGen = Number((value.match(/a(\d+)/i) || [])[1] || 0);
    return 50000 + appleGen * 100 + maxNumber;
  }

  if (lower.includes("snapdragon")) {
    return 40000 + getSnapdragonModel(lower);
  }

  if (lower.includes("dimensity")) {
    return 30000 + maxNumber;
  }

  if (lower.includes("exynos")) {
    return 28000 + maxNumber;
  }

  if (lower.includes("tensor")) {
    const tensorGen = Number((lower.match(/\bg\s*(\d+)/) || [])[1] || 0);
    return 29000 + tensorGen * 100 + maxNumber;
  }

  return maxNumber || null;
};

const parseOsVersion = (value) => {
  if (typeof value !== "string") return null;
  return toNumber(value);
};

export const extractNumber = (value) => toNumber(value);

export const parseComparableValue = (spec, value) => {
  if (isMissingValue(value)) return null;

  switch (spec) {
    case "Price":
    case "Battery":
    case "RefreshRate":
    case "Camera":
    case "FrontCamera":
    case "BackCamera":
    case "Weight":
    case "LaunchYear":
    case "Charging":
    case "Display":
    case "RAM":
      return toNumber(value);
    case "Storage":
      return parseStorageToGb(value);
    case "OS":
      return parseOsVersion(value);
    case "Processor":
      return parseProcessorScore(value);
    case "Availability":
      return typeof value === "boolean" ? value : String(value).toLowerCase() === "true";
    default:
      return null;
  }
};

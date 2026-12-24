import { COMPARE_RULES } from "./compareRules.js";
import { parseComparableValue } from "./valueParsors.js";

// Battery is recorded as mAh, Wh, or hours depending on the device, and those
// figures cannot be ranked against each other.
const getBatteryUnit = (value) =>
  (String(value).match(/mah|wh|hours?/i) || [""])[0].toLowerCase().replace(/s$/, "");

const hasMixedUnits = (spec, values) => {
  if (spec !== "Battery") return false;
  const recorded = values.filter((value) => parseComparableValue(spec, value) !== null);
  return new Set(recorded.map(getBatteryUnit)).size > 1;
};

export const getBestIndices = (spec, values) => {
  const rule = COMPARE_RULES[spec];

  if (!rule) return [];

  if (rule.type === "text") {
    return [];
  }

  if (rule.type === "status") {
    return values
      .map((value, index) => (parseComparableValue(spec, value) ? index : null))
      .filter((index) => index !== null);
  }

  if (rule.type === "number") {
    if (hasMixedUnits(spec, values)) return [];

    const numericValues = values.map((value) => parseComparableValue(spec, value));
    const validValues = numericValues.filter((value) => typeof value === "number" && Number.isFinite(value));

    if (validValues.length === 0) {
      return [];
    }

    const bestValue =
      rule.better === "higher"
        ? Math.max(...validValues)
        : Math.min(...validValues);

    return numericValues
      .map((value, index) => (value === bestValue ? index : null))
      .filter((index) => index !== null);
  }

  return [];
};

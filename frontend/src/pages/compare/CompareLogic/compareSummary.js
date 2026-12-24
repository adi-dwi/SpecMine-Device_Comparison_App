import { COMPARE_RULES } from "./compareRules.js";
import { getBestIndices } from "./getBestIndices.js";
import { getSpecValue } from "./specExtractors.js";
import { parseComparableValue } from "./valueParsors.js";

// Chip names only give a rough ranking, and Camera repeats the back camera,
// so neither counts towards a device's lead.
const UNCOUNTED_SPECS = new Set(["Processor", "Camera"]);

// "5,000mAh" and "5000 mAh" are the same value written two ways.
const toComparableText = (value) => {
  const text = value !== null && typeof value === "object" ? JSON.stringify(value) : String(value);
  return text.toLowerCase().replace(/[\s,]/g, "");
};

export const isSameAcrossDevices = (devices, spec) =>
  new Set(devices.map((device) => toComparableText(getSpecValue(device, spec)))).size <= 1;

/**
 * Count the specs where each device has the best value. A spec counts only
 * when at least two devices have a value for it and they are not all tied.
 */
export const getSpecLeads = (devices, specs) => {
  const leads = devices.map(() => 0);

  for (const spec of specs) {
    if (COMPARE_RULES[spec]?.type !== "number" || UNCOUNTED_SPECS.has(spec)) continue;

    const values = devices.map((device) => getSpecValue(device, spec));
    const recorded = values.filter((value) => parseComparableValue(spec, value) !== null).length;
    const best = getBestIndices(spec, values);
    if (recorded < 2 || best.length === recorded) continue;

    for (const index of best) leads[index] += 1;
  }

  return leads;
};

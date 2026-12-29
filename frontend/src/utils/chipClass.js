import { isRecorded } from "./deviceSpecs.js";

export const CHIP_CLASSES = { 1: "Entry-level", 2: "Mid-range", 3: "Upper mid-range", 4: "High-end" };

/*
 * Grouped by the chip's fast cores, not by its name. Names mislead: a Snapdragon 6s
 * Gen 1 has older cores than a Snapdragon 4 Gen 2. This is not a benchmark result.
 *   1: older cores (Cortex-A53, A55, A73 or A75)
 *   2: two newer cores (Cortex-A76 or A78)
 *   3: four or more newer cores, or two of a later design
 *   4: the makers' performance chips just below their flagships
 */
const CHIPS_BY_CLASS = {
  1: [
    "exynos 850", "helio g37", "helio g50", "helio g81", "helio g85", "helio g88", "helio g91", "snapdragon 6s gen 1",
    "unisoc sc9863a", "unisoc t606", "unisoc t612", "unisoc t615",
  ],
  2: [
    "dimensity 1080", "dimensity 6020", "dimensity 6080", "dimensity 6300", "dimensity 7020", "dimensity 7025", "dimensity 7050",
    "dimensity 900", "exynos 1280", "exynos 1330", "helio g99", "helio g100", "snapdragon 4 gen 2", "snapdragon 480+", "snapdragon 695",
    "snapdragon 6s gen 3",
  ],
  3: [
    "dimensity 7200", "dimensity 7300", "exynos 1380", "snapdragon 6 gen 1", "snapdragon 778g", "snapdragon 782g",
    "snapdragon 7s gen 2", "snapdragon 7s gen 3",
  ],
  4: ["dimensity 8020", "dimensity 8200", "dimensity 8300", "dimensity 8400", "snapdragon 7+ gen 2", "snapdragon 7+ gen 3"],
};

const classByChip = new Map(
  Object.entries(CHIPS_BY_CLASS).flatMap(([level, chips]) => chips.map((chip) => [chip, Number(level)]))
);

// "MediaTek Dimensity 8300-Ultra" and "Dimensity 8300" are the same design.
const normalizeChip = (name) =>
  name.toLowerCase()
    .replace(/^(qualcomm|mediatek|samsung)\s+/, "")
    .replace(/[\s-]+(ultra|ultimate|energy)$/, "")
    .replace(/\s+plus\b/, "+")
    .replace(/\s+/g, " ")
    .trim();

/** The chip's class from 1 to 4, or null for a chip that isn't listed above. */
export const getChipClass = (device) =>
  (isRecorded(device?.processor) ? classByChip.get(normalizeChip(String(device.processor))) ?? null : null);

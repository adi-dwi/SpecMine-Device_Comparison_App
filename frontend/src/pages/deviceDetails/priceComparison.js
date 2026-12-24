import {
  getBatteryMah, getPrice, getRamGb, getScreenInches, getStorageGb, getWeightGrams, isRecorded, isSameModel, uniqueModels,
} from "../../utils/deviceSpecs.js";

export const PRICE_RANGE = 0.2;
const MIN_PEERS = 8;
const STRONG = 0.65;

const METRICS = [
  { key: "battery", label: "Battery capacity", field: "battery", read: getBatteryMah, more: "bigger", less: "smaller" },
  { key: "ram", label: "RAM", field: "ram", read: getRamGb, more: "more", less: "less" },
  { key: "storage", label: "Storage", field: "storage", read: getStorageGb, more: "more", less: "less" },
  { key: "weight", label: "Weight", field: "mobileWeight", read: getWeightGrams, lowerIsBetter: true, more: "lighter", less: "heavier" },
  { key: "screen", label: "Screen size", field: "display", read: getScreenInches, neutral: true, more: "bigger", less: "smaller" },
];

export const getPriceBand = (device) => {
  const price = getPrice(device);
  if (price === null) return null;
  return { min: Math.floor(price * (1 - PRICE_RANGE)), max: Math.ceil(price * (1 + PRICE_RANGE)) };
};

/**
 * Compare a device with other models in its category at a similar price. Peers are
 * counted once per model, using the version closest in price. Returns null when
 * there are too few to say anything useful.
 */
export const getPriceStanding = (device, nearby) => {
  const price = getPrice(device);
  if (price === null) return null;

  const peers = uniqueModels(
    nearby
      .filter((other) => other.id !== device.id && getPrice(other) !== null && !isSameModel(other, device))
      .sort((first, second) =>
        Math.abs(getPrice(first) - price) - Math.abs(getPrice(second) - price)
        || String(first.id).localeCompare(String(second.id)))
  );
  if (peers.length < MIN_PEERS) return null;

  const rows = METRICS.flatMap((metric) => {
    const value = metric.read(device);
    const values = peers.map(metric.read).filter((other) => other !== null);
    if (value === null || values.length < MIN_PEERS) return [];

    const better = (first, second) => (metric.lowerIsBetter ? first < second : first > second);
    const ahead = values.filter((other) => better(value, other)).length / values.length;
    const behind = values.filter((other) => better(other, value)).length / values.length;
    const percent = Math.round(Math.max(ahead, behind) * 100);
    const summary = percent === 0
      ? `Same as the other ${values.length} models`
      : `${ahead >= behind ? metric.more : metric.less} than ${percent}% of ${values.length} models`;

    return [{
      key: metric.key,
      label: metric.label,
      value: device[metric.field],
      ahead,
      position: ahead + (1 - ahead - behind) / 2,
      summary: summary[0].toUpperCase() + summary.slice(1),
      verdict: metric.neutral ? null : ahead >= STRONG ? "strong" : behind >= STRONG ? "weak" : null,
    }];
  });

  return rows.length ? { peerCount: peers.length, rows } : null;
};

/** Things a buyer should confirm because the catalog can't answer them. */
export const getBuyerChecks = (device, sectionKey, currentYear) => {
  const checks = [];
  const year = Number.parseInt(device.launchedYear, 10);
  const hasScreen = ["phones", "tablets", "laptops", "tvs"].includes(sectionKey);
  const isHandheld = ["phones", "tablets"].includes(sectionKey);

  if (Number.isFinite(year) && currentYear - year >= 3 && isHandheld) {
    checks.push({
      title: "Software updates",
      text: `This launched in ${year}. Look up how much longer the maker promises Android, iOS or security updates for it.`,
      term: "software-updates",
    });
  }
  if (hasScreen && !isRecorded(device.refreshRate)) {
    checks.push({ title: "Refresh rate", text: "We have no refresh rate recorded for this model. Check it on the maker's page.", term: "refresh-rate" });
  }
  if (isHandheld && !isRecorded(device.charging)) {
    checks.push({ title: "Charging speed", text: "We have no charging speed recorded. Check it, and whether a charger comes in the box.", term: "charging" });
  }
  if (isHandheld && isRecorded(device.camera)) {
    checks.push({ title: "Camera quality", text: "Megapixels don't tell you how photos turn out. Look at sample shots, especially in low light.", term: "camera" });
  }
  checks.push({ title: "Today's price", text: "The price here is the one recorded in our catalog. Shops change theirs often, so compare a few before paying." });
  return checks;
};

import {
  formatPrice, getBatteryMah, getLaunchYear, getPlatform, getPrice, getRamGb,
  getScreenInches, getStorageGb, getWeightGrams, isRecorded, isSameModel,
} from "../../../utils/deviceSpecs.js";

const formatStorage = (gb) => (gb >= 1024 ? `${gb / 1024}TB` : `${gb}GB`);

// `gap` is the smallest difference worth choosing a device over.
const TRAITS = [
  { name: "price", labels: ["Cheaper", "Cheapest"], read: getPrice, lowerIsBetter: true, gap: (best) => best * 0.05, format: formatPrice },
  { name: "battery", labels: ["Bigger battery", "Biggest battery"], read: getBatteryMah, gap: (best) => best * 0.04, format: (value) => `${value.toLocaleString("en-IN")}mAh`, sections: ["phones", "tablets"] },
  { name: "RAM", labels: ["More RAM", "Most RAM"], read: getRamGb, format: (value) => `${value}GB` },
  { name: "storage", labels: ["More storage", "Most storage"], read: getStorageGb, format: formatStorage },
  { name: "screen size", labels: ["Bigger screen", "Biggest screen"], read: getScreenInches, gap: () => 0.2, format: (value) => `${value} inches` },
  { name: "screen size", labels: ["Smaller screen", "Smallest screen"], read: getScreenInches, lowerIsBetter: true, gap: () => 0.2, format: (value) => `${value} inches`, sections: ["phones", "tablets", "laptops"] },
  { name: "weight", labels: ["Lighter", "Lightest"], read: getWeightGrams, lowerIsBetter: true, gap: () => 8, format: (value) => `${value}g` },
  { name: "launch year", labels: ["Newer", "Newest"], read: getLaunchYear, format: String },
];

const PLATFORM_REASONS = {
  apple: { label: "Runs Apple's system", detail: "Fits in with other Apple devices you own" },
  android: { label: "Runs Android", detail: "More brands to pick from if you switch later" },
};

const findLeader = (devices, { read, lowerIsBetter, gap = () => 0 }) => {
  const values = devices.map(read);
  if (values.some((value) => value === null)) return null;
  const order = values
    .map((value, index) => ({ value, index }))
    .sort((first, second) => (lowerIsBetter ? first.value - second.value : second.value - first.value));
  const [best, next] = order;
  const isWorthwhile = ({ value }) => {
    const difference = Math.abs(best.value - value);
    // Rounded so that 6.7 against 6.5 counts as a full 0.2.
    return difference > 0 && Math.round(difference * 1000) >= Math.round(gap(best.value) * 1000);
  };
  const isAhead = isWorthwhile(next);
  return { index: isAhead ? best.index : -1, isAlike: !isWorthwhile(order.at(-1)), best: best.value, next: next.value };
};

/**
 * Reasons to pick each device over the others, from specs recorded for all of them.
 * `alike` names the specs that don't separate them; `unknown` the ones a buyer has
 * to look up because at least one device lacks them.
 */
export const getSuitability = (devices, sectionKey) => {
  const reasons = devices.map(() => []);
  const alike = new Set();
  const isPair = devices.length === 2;

  for (const trait of TRAITS) {
    if (trait.sections && !trait.sections.includes(sectionKey)) continue;
    const leader = findLeader(devices, trait);
    if (!leader) continue;
    if (leader.isAlike) alike.add(trait.name);
    if (leader.index === -1) continue;
    reasons[leader.index].push({
      label: trait.labels[isPair ? 0 : 1],
      detail: isPair
        ? `${trait.format(leader.best)} against ${trait.format(leader.next)}`
        : `${trait.format(leader.best)}, next is ${trait.format(leader.next)}`,
    });
  }

  if (["phones", "tablets"].includes(sectionKey)) {
    const platforms = devices.map(getPlatform);
    if (!platforms.includes(null) && new Set(platforms).size > 1) {
      platforms.forEach((platform, index) => reasons[index].push(PLATFORM_REASONS[platform]));
    }
  }

  const unknown = ["phones", "tablets"].includes(sectionKey)
    ? [["refreshRate", "refresh rate"], ["charging", "charging speed"]]
      .filter(([field]) => devices.some((device) => !isRecorded(device[field])))
      .map(([, name]) => name)
    : [];

  return {
    reasons,
    alike: [...alike],
    unknown,
    isOneModel: devices.every((device) => isSameModel(device, devices[0])),
  };
};

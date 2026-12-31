const MISSING_TEXT = new Set(["", "n/a", "na", "not specified", "null", "undefined", "—"]);

export const isRecorded = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return !MISSING_TEXT.has(value.trim().toLowerCase());
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.some(isRecorded);
  if (typeof value === "object") return Object.values(value).some(isRecorded);
  return true;
};

const readNumber = (value, pattern) => {
  if (!isRecorded(value)) return null;
  const match = String(value).replace(/,/g, "").match(pattern);
  return match ? Number(match[1]) : null;
};

export const getPrice = (device) => {
  const price = Number(device?.price);
  return Number.isFinite(price) && price > 0 ? price : null;
};
export const getRamGb = (device) => readNumber(device?.ram, /(\d+(?:\.\d+)?)\s*GB/i);
export const getStorageGb = (device) => {
  const terabytes = readNumber(device?.storage, /(\d+(?:\.\d+)?)\s*TB/i);
  return terabytes === null ? readNumber(device?.storage, /(\d+(?:\.\d+)?)\s*GB/i) : terabytes * 1024;
};
export const getBatteryMah = (device) => readNumber(device?.battery, /(\d+(?:\.\d+)?)\s*mAh/i);
export const getScreenInches = (device) => readNumber(device?.display, /^\s*(\d+(?:\.\d+)?)/);
export const getWeightGrams = (device) => readNumber(device?.mobileWeight, /(\d+(?:\.\d+)?)\s*g/i);
export const getLaunchYear = (device) => readNumber(device?.launchedYear, /(\d{4})/);

export const getPlatform = (device) => {
  if (!isRecorded(device?.os)) return null;
  return /^(ios|ipados)/i.test(device.os.trim()) ? "apple" : "android";
};

export const formatPrice = (price) => {
  const value = Number(price);
  return price !== null && price !== "" && Number.isFinite(value) ? `Rs ${value.toLocaleString("en-IN")}` : "Price not recorded";
};

/** Brand and model, without repeating the brand when the model already starts with it. */
export const getDeviceName = (device) => {
  const brand = String(device?.brand ?? "").trim();
  const model = String(device?.model ?? "").trim();
  if (model.toLowerCase().startsWith(`${brand.toLowerCase()} `)) return model;
  return [brand, model].filter(Boolean).join(" ");
};

const getModelKey = (device) => getDeviceName(device).toLowerCase().replace(/\s+/g, " ").trim();

export const isSameModel = (first, second) => getModelKey(first) === getModelKey(second);

export const getVersion = (device) => [device?.ram, device?.storage].filter(isRecorded).join(", ");

/** The name, with RAM and storage added when another device in the list is the same model. */
export const getNameAmong = (device, devices) => {
  const name = getDeviceName(device);
  const hasTwin = devices.some((other) => other.id !== device.id && isSameModel(other, device));
  const version = getVersion(device);
  return hasTwin && version ? `${name} (${version})` : name;
};

/** Keep one entry per model: the first in the given order. */
export const uniqueModels = (devices) => {
  const seen = new Set();
  return devices.filter((device) => {
    const key = getModelKey(device);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

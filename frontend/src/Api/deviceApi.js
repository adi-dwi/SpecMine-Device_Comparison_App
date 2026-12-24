import { getApiUrl } from "./apiBase.js";

const getDevicePage = async (params = {}) => {
  const searchParams = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  );
  const suffix = searchParams.size ? `?${searchParams}` : "";
  const response = await fetch(getApiUrl(`/api/devices${suffix}`));

  if (!response.ok) {
    throw new Error("Failed to fetch devices");
  }

  const payload = await response.json();
  const devices = Array.isArray(payload) ? payload : payload.data;

  if (!Array.isArray(devices)) {
    return { data: [], meta: payload?.meta ?? { page: 1, totalPages: 1 } };
  }

  return {
    data: devices.filter((device) => device && typeof device === "object"),
    meta: payload?.meta ?? { page: 1, totalPages: 1 },
  };
};

const getDeviceBrands = async (category = "") => {
  const searchParams = new URLSearchParams();
  if (category) searchParams.set("category", category);
  const suffix = searchParams.size ? `?${searchParams}` : "";
  const response = await fetch(getApiUrl(`/api/devices/brands${suffix}`));

  if (!response.ok) {
    throw new Error("Failed to fetch device brands");
  }

  const payload = await response.json();
  const brands = Array.isArray(payload) ? payload : payload.data;
  return Array.isArray(brands) ? brands.filter((brand) => typeof brand === "string") : [];
};

/**
 * Search by brand, model, or both. The API matches brand and model separately, so
 * "Apple iPhone 11" finds nothing as one phrase. Then the first word is tried as the brand.
 */
const searchDevices = async ({ q = "", ...filters } = {}) => {
  const query = q.trim().replace(/\s+/g, " ");
  const result = await getDevicePage({ ...filters, q: query });
  const [brand, ...model] = query.split(" ");
  if (result.meta.total !== 0 || model.length === 0 || filters.brand) return result;
  return getDevicePage({ ...filters, brand, q: model.join(" ") });
};

const RANGE_PAGE_SIZE = 100;
const RANGE_CACHE_MS = 5 * 60_000;
const rangeCache = new Map();

/** Every device matching the filters, across all pages. Kept briefly to avoid refetching. */
const getDevicesInRange = (filters = {}) => {
  const key = JSON.stringify(Object.entries(filters).sort());
  const cached = rangeCache.get(key);
  if (cached && Date.now() - cached.savedAt < RANGE_CACHE_MS) return cached.request;

  const request = (async () => {
    const loadPage = (page) => getDevicePage({ ...filters, sort: "price_asc", limit: RANGE_PAGE_SIZE, page });
    const first = await loadPage(1);
    const otherPages = Array.from({ length: Math.max(0, (first.meta.totalPages ?? 1) - 1) }, (_, index) => index + 2);
    const rest = await Promise.all(otherPages.map(loadPage));
    return [first, ...rest].flatMap(({ data }) => data);
  })();

  rangeCache.set(key, { request, savedAt: Date.now() });
  request.catch(() => rangeCache.delete(key));
  return request;
};

export { getDeviceBrands, getDevicePage, getDevicesInRange, searchDevices };

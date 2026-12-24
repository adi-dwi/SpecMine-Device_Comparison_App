const STORAGE_KEY = "specmine_compare_selection_v1";
const MAX_COMPARE_DEVICES = 3;

const isSafeId = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);

export const getSavedCompareIds = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    if (stored?.version !== 1 || !Array.isArray(stored.ids)) return [];
    return [...new Set(stored.ids.filter(isSafeId))].slice(0, MAX_COMPARE_DEVICES);
  } catch {
    return [];
  }
};

export const saveCompareIds = (ids) => {
  try {
    const safeIds = ids.map(String).filter(isSafeId).slice(0, MAX_COMPARE_DEVICES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ids: safeIds }));
  } catch {
    // Comparing continues normally when storage is disabled or full.
  }
};

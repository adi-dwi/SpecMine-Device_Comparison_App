const MAX_PAGE_SIZE = 100;
const MAX_PAGE_OFFSET = 100_000;

const CATEGORY_FILTERS = {
  phones: ["phones", "phone", "smartphone", "smartphones", "mobile", "mobiles", "cellphone"],
  laptops: ["laptops", "laptop", "notebook", "ultrabook"],
  tablets: ["tablets", "tablet", "tab", "ipad"],
  earbuds: ["earbuds", "earbud", "buds", "tws"],
  headphones: ["headphones", "headphone", "headset"],
  tvs: ["tvs", "tv", "television", "smarttv", "smart-tv"],
};

const RAM_GB = "substring(UPPER(COALESCE(ram, payload->>'ram')) from '([0-9]+[.]?[0-9]*)[[:space:]]*GB')::numeric";
const LAUNCH_YEAR = "substring(COALESCE(\"launchedYear\", payload->>'launchedYear') from '[0-9]{4}')::int";
const STORAGE_TEXT = "UPPER(COALESCE(storage, payload->>'storage'))";
const STORAGE_GB = `(CASE WHEN ${STORAGE_TEXT} ~ '[0-9][[:space:]]*TB'
  THEN substring(${STORAGE_TEXT} from '([0-9]+[.]?[0-9]*)[[:space:]]*TB')::numeric * 1024
  ELSE substring(${STORAGE_TEXT} from '([0-9]+[.]?[0-9]*)[[:space:]]*GB')::numeric END)`;
const BATTERY_MAH = "substring(REPLACE(UPPER(COALESCE(battery, payload->>'battery')), ',', '') from '([0-9]+)[[:space:]]*MAH')::numeric";
const SCREEN_INCHES = "substring(COALESCE(display, payload->>'display') from '^[0-9]+[.]?[0-9]*')::numeric";
const IS_AVAILABLE = "COALESCE(available, LOWER(payload->>'available') = 'true')";

const SORT_EXPRESSIONS = {
  relevance: "brand ASC, model ASC, id ASC",
  price_asc: "price ASC NULLS LAST, brand ASC, model ASC, id ASC",
  price_desc: "price DESC NULLS LAST, brand ASC, model ASC, id ASC",
  ram_desc: `${RAM_GB} DESC NULLS LAST, brand ASC, model ASC, id ASC`,
  year_desc: `${LAUNCH_YEAR} DESC NULLS LAST, brand ASC, model ASC, id ASC`,
};

const invalidQuery = (message) => {
  const error = new Error(message);
  error.status = 400;
  error.code = "VALIDATION_ERROR";
  throw error;
};

const parsePositiveInt = (value, fallback, maximum) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (!/^\d+$/.test(String(value))) invalidQuery("Pagination values must be positive integers");
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) invalidQuery("Pagination values must be positive integers");
  return Math.min(parsed, maximum);
};

const parseOptionalNumber = (value, label) => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) invalidQuery(`${label} must be a non-negative number`);
  return parsed;
};

const getCategoryFilterValues = (category) => {
  const normalized = String(category ?? "").toLowerCase().replace(/[\s_-]+/g, "").trim();
  const matched = Object.entries(CATEGORY_FILTERS).find(([key, values]) =>
    key === normalized || values.some((value) => value.replace(/[\s_-]+/g, "") === normalized)
  );
  return matched ? matched[1] : [String(category).trim()];
};

const sanitizeDeviceFilters = (query = {}) => {
  const availability = String(query.availability ?? "all").trim().toLowerCase();
  if (!["all", "available", "unavailable"].includes(availability)) {
    invalidQuery("Availability must be all, available, or unavailable");
  }
  const sort = String(query.sort ?? "relevance").trim().toLowerCase();
  if (!Object.hasOwn(SORT_EXPRESSIONS, sort)) invalidQuery("Unsupported sort order");

  const limit = parsePositiveInt(query.limit, 24, MAX_PAGE_SIZE);

  return {
    page: parsePositiveInt(query.page, 1, Math.floor(MAX_PAGE_OFFSET / limit) + 1),
    limit,
    search: readText(query.q, 100),
    category: readText(query.category, 60),
    brand: readText(query.brand, 60),
    availability,
    minPrice: parseOptionalNumber(query.minPrice, "Minimum price"),
    maxPrice: parseOptionalNumber(query.maxPrice, "Maximum price"),
    minRam: parseOptionalNumber(query.minRam, "Minimum RAM"),
    minStorage: parseOptionalNumber(query.minStorage, "Minimum storage"),
    minBattery: parseOptionalNumber(query.minBattery, "Minimum battery"),
    minYear: parseOptionalNumber(query.minYear, "Launch year"),
    sort,
  };
};

// Text columns can't hold a NUL character, and PostgreSQL rejects one in a parameter.
const readText = (value, maxLength) => String(value ?? "").replaceAll("\0", "").trim().slice(0, maxLength);

// % and _ are wildcards in LIKE patterns, so typed ones need escaping.
const escapeLike = (value) => value.replace(/[\\%_]/g, "\\$&");

const buildCategoryCondition = (category, add) => {
  const categories = getCategoryFilterValues(category);
  const placeholder = add(categories);
  const categoryColumn = "COALESCE(category, payload->>'category')";
  return categories === CATEGORY_FILTERS.phones
    ? `(${categoryColumn} ILIKE ANY(${placeholder}::text[]) OR (${categoryColumn} IS NULL OR BTRIM(${categoryColumn}) = ''))`
    : `${categoryColumn} ILIKE ANY(${placeholder}::text[])`;
};

/**
 * The whole phrase, or every word in any order. A number has to stand alone, so
 * "nord 3" doesn't bring up the Nord N30.
 */
const buildSearchCondition = (search, add) => {
  const name = "(brand || ' ' || model)";
  const phrase = `${name} ILIKE ${add(`%${escapeLike(search.replace(/\s+/g, " "))}%`)}`;
  const words = search.split(/\s+/);
  if (words.length === 1) return phrase;
  const everyWord = words.map((word) => /^\d+$/.test(word)
    ? `${name} ~ ${add(`(^|[^0-9])${word}([^0-9]|$)`)}`
    : `${name} ILIKE ${add(`%${escapeLike(word)}%`)}`);
  return `(${phrase} OR (${everyWord.join(" AND ")}))`;
};

const buildDeviceCatalogQuery = (filters) => {
  const conditions = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.search) conditions.push(buildSearchCondition(filters.search, add));
  if (filters.category) conditions.push(buildCategoryCondition(filters.category, add));
  if (filters.brand) conditions.push(`brand ILIKE ${add(escapeLike(filters.brand))}`);
  if (filters.minPrice !== null) conditions.push(`price >= ${add(filters.minPrice)}::numeric`);
  if (filters.maxPrice !== null) conditions.push(`price <= ${add(filters.maxPrice)}::numeric`);
  if (filters.availability !== "all") {
    const value = filters.availability === "available";
    conditions.push(`${IS_AVAILABLE} = ${add(value)}`);
  }
  if (filters.minRam !== null) conditions.push(`${RAM_GB} >= ${add(filters.minRam)}::numeric`);
  if (filters.minStorage !== null) conditions.push(`${STORAGE_GB} >= ${add(filters.minStorage)}::numeric`);
  if (filters.minBattery !== null) conditions.push(`${BATTERY_MAH} >= ${add(filters.minBattery)}::numeric`);
  if (filters.minYear !== null) conditions.push(`${LAUNCH_YEAR} >= ${add(filters.minYear)}::numeric`);

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const countSql = `SELECT COUNT(*)::int AS count FROM devices ${where}`;
  const limit = add(filters.limit);
  const offset = add((filters.page - 1) * filters.limit);
  const dataSql = `
    SELECT * FROM devices ${where}
    ORDER BY ${SORT_EXPRESSIONS[filters.sort]}
    LIMIT ${limit} OFFSET ${offset}`;

  return { countSql, dataSql, params, filterParams: params.slice(0, -2) };
};

const buildDeviceBrandsQuery = (category = "") => {
  // Some brands are spelled two ways ("POCO" and "Poco"). List each once, as it is usually spelled.
  const buildSql = (condition) => `
    SELECT mode() WITHIN GROUP (ORDER BY brand) AS brand FROM devices
    WHERE ${condition}
    GROUP BY LOWER(brand) ORDER BY LOWER(brand)`;
  if (!category) return { sql: buildSql("BTRIM(brand) <> ''"), params: [] };
  const params = [];
  const categoryCondition = buildCategoryCondition(category, (value) => {
    params.push(value);
    return `$${params.length}`;
  });
  return {
    sql: buildSql(`BTRIM(brand) <> '' AND ${categoryCondition}`),
    params,
  };
};

const readNumber = (value, pattern) => {
  const match = String(value ?? "").match(pattern);
  return match ? Number(match[1]) : null;
};

/**
 * Closest matches in the same category. Price and screen size weigh most, then RAM and
 * launch year. Other variants of the same model are left out, and each remaining
 * model appears once.
 */
const buildSimilarDevicesQuery = (device, limit) => {
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  const conditions = [
    `id <> ${add(String(device.id))}`,
    buildCategoryCondition(device.category || "phones", add),
    `NOT (LOWER(brand) = LOWER(${add(device.brand)}) AND LOWER(model) = LOWER(${add(device.model)}))`,
  ];

  const scores = [`CASE WHEN ${IS_AVAILABLE} THEN 0 ELSE 0.25 END`];
  const price = Number(device.price);
  if (Number.isFinite(price) && price > 0) {
    const target = add(price);
    scores.push(`COALESCE(ABS(price - ${target}::numeric) / ${target}::numeric, 1)`);
  }
  const ram = readNumber(device.ram, /(\d+(?:\.\d+)?)\s*GB/i);
  if (ram) {
    const target = add(ram);
    scores.push(`COALESCE(ABS(${RAM_GB} - ${target}::numeric) / ${target}::numeric, 1) * 0.5`);
  }
  const screen = readNumber(device.display, /^(\d+(?:\.\d+)?)/);
  if (screen) scores.push(`COALESCE(ABS(${SCREEN_INCHES} - ${add(screen)}::numeric), 2) * 0.2`);
  const year = readNumber(device.launchedYear, /(\d{4})/);
  if (year) scores.push(`COALESCE(ABS(${LAUNCH_YEAR} - ${add(year)}::int), 3) * 0.1`);

  const sql = `
    SELECT * FROM (
      SELECT DISTINCT ON (LOWER(brand), LOWER(model)) *, ${scores.join(" + ")} AS match_score
      FROM devices
      WHERE ${conditions.join(" AND ")}
      ORDER BY LOWER(brand), LOWER(model), match_score, id
    ) AS candidates
    ORDER BY match_score, id
    LIMIT ${add(limit)}`;

  return { sql, params };
};

export {
  MAX_PAGE_SIZE,
  MAX_PAGE_OFFSET,
  buildDeviceBrandsQuery,
  buildDeviceCatalogQuery,
  buildSimilarDevicesQuery,
  getCategoryFilterValues,
  readText,
  sanitizeDeviceFilters,
};

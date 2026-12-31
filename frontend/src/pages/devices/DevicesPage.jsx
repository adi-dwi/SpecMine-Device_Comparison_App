import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import Spinner from "../../components/Global-components/Spinner";
import { getDeviceBrands, searchDevices } from "../../Api/deviceApi";
import { usePageTitle } from "../../hooks/usePageTitle";
import DeviceCard from "./DeviceCard";
import DeviceSectionSidebar from "../../components/Global-components/DeviceSectionSidebar";
import { useCompare } from "../compare/context/useCompare";
import { getSectionMeta } from "./deviceSections";
import { useListScroll } from "./useListScroll";
import CategoryShortcuts from "./CategoryShortcuts";

const BATCH_SIZE = 24;
// The API returns at most 100 devices at a time, so earlier batches reload four at a time.
const RESTORE_BATCHES = 4;
const RAM_FILTER_SECTIONS = new Set(["phones", "laptops", "tablets", "tvs"]);
const STORAGE_FILTER_SECTIONS = new Set(["phones", "laptops", "tablets"]);
const BATTERY_FILTER_SECTIONS = new Set(["phones", "tablets"]);
const DEFAULT_FILTERS = {
  availability: "all",
  brand: "all",
  minPrice: "",
  maxPrice: "",
  minRam: "",
  minStorage: "",
  minBattery: "",
  minYear: "",
  sort: "relevance",
};

const LOAD_ERROR = "Check your connection and try again. If it keeps happening, come back in a few minutes.";

const DevicesPage = ({ sectionKey = "phones" }) => {
  const [devices, setDevices] = useState([]);
  const [availableBrands, setAvailableBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [meta, setMeta] = useState({ page: 1, limit: BATCH_SIZE, total: 0, totalPages: 0 });
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsRef = useRef(searchParams);
  const pendingQueryRef = useRef(null);
  useEffect(() => {
    // While quick changes are queued, earlier ones may still render. Wait for the last.
    if (pendingQueryRef.current !== null && pendingQueryRef.current !== searchParams.toString()) return;
    pendingQueryRef.current = null;
    searchParamsRef.current = searchParams;
  }, [searchParams]);

  const commitQuery = useCallback((next) => {
    searchParamsRef.current = next;
    pendingQueryRef.current = next.toString();
    setSearchParams(next, { replace: true });
  }, [setSearchParams]);
  const { selectedDevices, toggleCompare } = useCompare();
  const searchTerm = searchParams.get("search")?.trim() || "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const filters = Object.fromEntries(
    Object.entries(DEFAULT_FILTERS).map(([key, fallback]) => [key, searchParams.get(key) || fallback])
  );
  const activeSection = getSectionMeta(sectionKey);
  usePageTitle(activeSection.label);
  const loadMoreSentinelRef = useRef(null);
  const priceCommitTimerRef = useRef(null);
  const hasLoadedCatalogRef = useRef(false);
  const loadedRef = useRef({ queryKey: "", page: 0 });
  const location = useLocation();
  const navigationType = useNavigationType();
  useListScroll(`${location.pathname}${location.search}`, { isReady: !loading, shouldRestore: navigationType === "POP" });
  const [priceDrafts, setPriceDrafts] = useState({ minPrice: filters.minPrice, maxPrice: filters.maxPrice });

  useEffect(() => {
    setPriceDrafts({ minPrice: filters.minPrice, maxPrice: filters.maxPrice });
  }, [filters.minPrice, filters.maxPrice]);

  useEffect(() => () => window.clearTimeout(priceCommitTimerRef.current), []);

  useEffect(() => {
    let cancelled = false;
    const fetchBrands = async () => {
      try {
        const brands = await getDeviceBrands(activeSection.key);
        if (!cancelled) setAvailableBrands(brands);
      } catch (error) {
        console.error("Failed to fetch brands", error.message);
      }
    };
    setAvailableBrands([]);
    fetchBrands();
    return () => { cancelled = true; };
  }, [activeSection.key, retryCount]);

  useEffect(() => {
    let cancelled = false;
    const fetchPage = async () => {
      if (page === 1) {
        if (hasLoadedCatalogRef.current) setRefreshing(true);
        else setLoading(true);
      }
      else setLoadingMore(true);
      try {
        const query = {
          q: searchTerm,
          category: activeSection.key,
          brand: filters.brand === "all" ? "" : filters.brand,
          availability: filters.availability,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          minRam: filters.minRam,
          minStorage: filters.minStorage,
          minBattery: filters.minBattery,
          minYear: filters.minYear,
          sort: filters.sort,
        };
        const queryKey = JSON.stringify(query);
        const isNextBatch = loadedRef.current.queryKey === queryKey && loadedRef.current.page === page - 1;
        // Opening a link or coming back to a later page has none of the earlier batches yet.
        const isRestore = page > 1 && !isNextBatch;
        const limit = isRestore ? BATCH_SIZE * RESTORE_BATCHES : BATCH_SIZE;
        const requestedPages = isRestore
          ? Array.from({ length: Math.ceil(page / RESTORE_BATCHES) }, (_, index) => index + 1)
          : [page];
        const results = await Promise.all(requestedPages.map((number) => searchDevices({ ...query, page: number, limit })));
        if (cancelled) return;
        const loaded = results.flatMap(({ data }) => data);
        const { total } = results[0].meta;
        loadedRef.current = { queryKey, page };
        setDevices((current) => isNextBatch ? [...current, ...loaded] : loaded.slice(0, page * BATCH_SIZE));
        setMeta({ page, limit: BATCH_SIZE, total, totalPages: Math.ceil(total / BATCH_SIZE) });
        setLoadError("");
      } catch {
        if (!cancelled) setLoadError(LOAD_ERROR);
      } finally {
        if (!cancelled) {
          hasLoadedCatalogRef.current = true;
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    };
    fetchPage();
    return () => { cancelled = true; };
  }, [activeSection.key, page, searchTerm, filters.availability, filters.brand, filters.minPrice, filters.maxPrice, filters.minRam, filters.minStorage, filters.minBattery, filters.minYear, filters.sort, retryCount]);

  const hasMore = !refreshing && page < meta.totalPages;

  const updateQuery = (updates) => {
    const currentParams = searchParamsRef.current;
    const next = new URLSearchParams(currentParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === "" || value === undefined || value === DEFAULT_FILTERS[key]) next.delete(key);
      else next.set(key, String(value));
    }
    next.delete("page");
    if (next.toString() === currentParams.toString()) return;
    setRefreshing(true);
    commitQuery(next);
  };

  const handlePriceChange = (key, value) => {
    const drafts = { ...priceDrafts, [key]: value };
    setPriceDrafts(drafts);
    window.clearTimeout(priceCommitTimerRef.current);
    priceCommitTimerRef.current = window.setTimeout(() => {
      updateQuery(drafts);
    }, 400);
  };

  const loadNextPage = useCallback(() => {
    if (!hasMore || loadingMore) return;
    const next = new URLSearchParams(searchParamsRef.current);
    next.set("page", String(page + 1));
    commitQuery(next);
  }, [hasMore, loadingMore, page, commitQuery]);

  useEffect(() => {
    if (!hasMore || loadingMore) return;

    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadNextPage();
      },
      { rootMargin: "400px 0px" }
    );

    observer.observe(sentinel);

    return () => {
      if (sentinel) observer.unobserve(sentinel);
    };
  }, [hasMore, loadingMore, devices.length, page, loadNextPage]);

  const activeFilterCount = Object.keys(DEFAULT_FILTERS).filter((key) => filters[key] !== DEFAULT_FILTERS[key]).length;

  const retryButton = (
    <button
      type="button"
      onClick={() => setRetryCount((count) => count + 1)}
      className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-700"
    >
      Try again
    </button>
  );

  if (loading) {
    return <Spinner loading={loading} />;
  }

  if (loadError && devices.length === 0 && meta.total === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-medium text-slate-700 dark:text-slate-200">We couldn't load the devices</p>
        <p className="mb-5 mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">{loadError}</p>
        {retryButton}
      </div>
    );
  }

  if (devices.length === 0 && meta.total > 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-medium text-slate-700 dark:text-slate-200">No devices to display</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Please check back later or try again.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
      <div className="xl:sticky xl:top-24 xl:self-start">
        <DeviceSectionSidebar
          activeSectionKey={activeSection.key}
          title="SpecMine"
          subtitle="Browse device families"
        />
      </div>

      <div className="flex flex-col gap-7">
        <section className="space-y-5 rounded-[30px] border border-slate-200/80 bg-white/90 p-6 shadow-[0_18px_60px_-45px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900/70">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-sky-700 dark:text-sky-300">
              Device Index
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900 dark:text-slate-50 md:text-5xl">
              {activeSection.label}
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              {activeSection.description}
            </p>
            {searchTerm && (
              <p className="mt-3 text-sm text-sky-700 dark:text-sky-300">
                Search results for "{searchTerm}"
                <button
                  onClick={() => updateQuery({ search: "" })}
                  className="ml-3 text-slate-500 underline underline-offset-4 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear
                </button>
              </p>
            )}
          </div>

          {!searchTerm && (
            <CategoryShortcuts
              sectionKey={activeSection.key}
              brands={availableBrands}
              maxPrice={filters.maxPrice}
              onPickMaxPrice={(maxPrice) => updateQuery({ minPrice: "", maxPrice })}
            />
          )}

          <div className="rounded-[24px] bg-sky-50/70 p-4 ring-1 ring-sky-100 dark:bg-slate-800/80 dark:ring-slate-700">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              <div>
                <label htmlFor="availability-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Availability
                </label>
                <select
                  id="availability-filter"
                  value={filters.availability}
                  onChange={(e) => updateQuery({ availability: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="all">All</option>
                  <option value="available">In stock</option>
                  <option value="unavailable">Out of stock</option>
                </select>
              </div>

              <div>
                <label htmlFor="brand-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Brand
                </label>
                <select
                  id="brand-filter"
                  value={filters.brand}
                  onChange={(e) => updateQuery({ brand: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="all">All brands</option>
                  {availableBrands.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="min-price-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Min price (Rs)
                </label>
                <input
                  id="min-price-filter"
                  type="number"
                  min="0"
                  value={priceDrafts.minPrice}
                  onChange={(e) => handlePriceChange("minPrice", e.target.value)}
                  placeholder="e.g. 20000"
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="max-price-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Max price (Rs)
                </label>
                <input
                  id="max-price-filter"
                  type="number"
                  min="0"
                  value={priceDrafts.maxPrice}
                  onChange={(e) => handlePriceChange("maxPrice", e.target.value)}
                  placeholder="e.g. 80000"
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              {RAM_FILTER_SECTIONS.has(activeSection.key) && (
                <div>
                  <label htmlFor="min-ram-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    Min RAM
                  </label>
                  <select
                    id="min-ram-filter"
                    value={filters.minRam}
                    onChange={(e) => updateQuery({ minRam: e.target.value })}
                    className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">Any</option>
                    <option value="4">4 GB+</option>
                    <option value="6">6 GB+</option>
                    <option value="8">8 GB+</option>
                    <option value="12">12 GB+</option>
                    <option value="16">16 GB+</option>
                  </select>
                </div>
              )}

              {STORAGE_FILTER_SECTIONS.has(activeSection.key) && (
                <div>
                  <label htmlFor="min-storage-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    Min storage
                  </label>
                  <select
                    id="min-storage-filter"
                    value={filters.minStorage}
                    onChange={(e) => updateQuery({ minStorage: e.target.value })}
                    className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">Any</option>
                    <option value="64">64 GB+</option>
                    <option value="128">128 GB+</option>
                    <option value="256">256 GB+</option>
                    <option value="512">512 GB+</option>
                    <option value="1024">1 TB+</option>
                  </select>
                </div>
              )}

              {BATTERY_FILTER_SECTIONS.has(activeSection.key) && (
                <div>
                  <label htmlFor="min-battery-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    Min battery
                  </label>
                  <select
                    id="min-battery-filter"
                    value={filters.minBattery}
                    onChange={(e) => updateQuery({ minBattery: e.target.value })}
                    className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">Any</option>
                    <option value="4000">4,000 mAh+</option>
                    <option value="5000">5,000 mAh+</option>
                    <option value="6000">6,000 mAh+</option>
                    <option value="7000">7,000 mAh+</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="min-year-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Launched
                </label>
                <select
                  id="min-year-filter"
                  value={filters.minYear}
                  onChange={(e) => updateQuery({ minYear: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">Any</option>
                  <option value="2025">2025 or later</option>
                  <option value="2024">2024 or later</option>
                  <option value="2023">2023 or later</option>
                  <option value="2022">2022 or later</option>
                  <option value="2020">2020 or later</option>
                </select>
              </div>

              <div>
                <label htmlFor="sort-filter" className="mb-1 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Sort by
                </label>
                <select
                  id="sort-filter"
                  value={filters.sort}
                  onChange={(e) => updateQuery({ sort: e.target.value })}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="relevance">Name</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="ram_desc">RAM: high to low</option>
                  <option value="year_desc">Newest launch year</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Narrow the list quickly with a few practical filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  window.clearTimeout(priceCommitTimerRef.current);
                  setPriceDrafts({ minPrice: "", maxPrice: "" });
                  updateQuery(DEFAULT_FILTERS);
                }}
                className="text-xs font-semibold text-sky-700 underline underline-offset-4 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200"
              >
                Clear filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
              </button>
            </div>
          </div>
        </section>

        {/* Floating Compare Button: only shows when 2 or more devices are selected, positioned safely above the footer with z-[80] */}
        {selectedDevices.length >= 2 && (
          <div className="fixed bottom-6 right-6 z-[80] flex items-center gap-3 rounded-full border border-slate-300 bg-white/95 px-5 py-3 shadow-lg backdrop-blur-xl transition-all duration-300 dark:border-slate-700 dark:bg-slate-900/95 sm:bottom-28 sm:right-8">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Ready to compare <span className="font-bold text-sky-700 dark:text-sky-400">{selectedDevices.length}</span>/3
            </p>
            <button
              onClick={() => navigate("/compare")}
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-400 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
            >
              Compare Now
              <FiArrowRight className="text-xs" />
            </button>
          </div>
        )}

        <section>
          {loadError && (
            <div role="status" className="mb-4 flex flex-wrap items-center gap-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
              <p>We couldn't load the devices. {loadError}</p>
              {retryButton}
            </div>
          )}
          {refreshing && (
            <p role="status" className="mb-4 text-sm text-slate-500 dark:text-slate-400">Updating results…</p>
          )}
          {meta.total === 0 ? (
            <div className="rounded-[28px] border border-slate-300 bg-slate-100/70 p-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <p className="text-base font-medium text-slate-700 dark:text-slate-200">
                No devices matched in {activeSection.label}.
              </p>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Try adjusting your filters, category, or search term.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {devices.map((device) => {
                  const isSelected = selectedDevices.some((d) => d.id === device.id);
                  return (
                    <DeviceCard
                      key={device.id}
                      device={device}
                      isSelected={isSelected}
                      onToggleCompare={toggleCompare}
                    />
                  );
                })}
              </div>

              {/* Infinite scroll sentinel & status */}
              {hasMore && (
                <div ref={loadMoreSentinelRef} className="mt-8 flex flex-col items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={loadNextPage}
                    disabled={loadingMore}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
                  >
                    {loadingMore ? "Loading more devices…" : `Load More Devices (${Math.max(0, meta.total - devices.length)} remaining)`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default DevicesPage;

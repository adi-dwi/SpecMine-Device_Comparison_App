import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PageIntro from "../components/Global-components/PageIntro";
import SearchBar from "../components/Global-components/SearchBar";
import { searchDevices } from "../Api/deviceApi";
import { useCompare } from "./compare/context/useCompare";
import DeviceCard from "./devices/DeviceCard";
import { DEVICE_SECTIONS, getDeviceSectionKey } from "./devices/deviceSections";
import { usePageTitle } from "../hooks/usePageTitle";

const PAGE_SIZE = 24;
const EMPTY = { query: null, devices: [], total: 0, page: 1, totalPages: 1, failed: false };

const SearchPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get("q")?.trim() || "";
  usePageTitle(query ? `Search: ${query}` : "Search");
  const { selectedDevices, toggleCompare } = useCompare();
  const [draft, setDraft] = useState(query);
  const [results, setResults] = useState(EMPTY);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setDraft(query);
    if (!query) return undefined;
    let cancelled = false;
    searchDevices({ q: query, limit: PAGE_SIZE })
      .then(({ data, meta }) => {
        if (!cancelled) setResults({ query, devices: data, total: meta.total ?? data.length, page: 1, totalPages: meta.totalPages, failed: false });
      })
      .catch(() => { if (!cancelled) setResults({ ...EMPTY, query, failed: true }); });
    return () => { cancelled = true; };
  }, [query]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = results.page + 1;
      const { data } = await searchDevices({ q: query, limit: PAGE_SIZE, page });
      setResults((current) => current.query === query ? { ...current, devices: [...current.devices, ...data], page } : current);
    } catch (error) {
      console.error("Failed to load more results", error.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const isLoading = Boolean(query) && results.query !== query;
  const groups = DEVICE_SECTIONS
    .map((section) => ({ section, devices: results.devices.filter((device) => getDeviceSectionKey(device) === section.key) }))
    .filter(({ devices }) => devices.length > 0);

  let status = "Type a brand or model to search every category.";
  if (query) {
    if (isLoading) status = "Searching…";
    else if (results.failed) status = "We couldn't load the results. Please try again.";
    else if (results.total === 0) status = `Nothing matches "${query}". Check the spelling, or try only the brand or only the model.`;
    else status = `${results.total} ${results.total === 1 ? "result" : "results"} for "${query}"`;
  }

  return (
    <div className="space-y-8">
      <PageIntro title="Search" />
      <SearchBar value={draft} onChange={setDraft} onSubmit={(value) => navigate(value ? `/search?q=${encodeURIComponent(value)}` : "/search")} />
      <p role="status" className="text-slate-600 dark:text-slate-300">{status}</p>

      {!isLoading && query && groups.map(({ section, devices }) => (
        <section key={section.key} aria-labelledby={`results-${section.key}`}>
          <h2 id={`results-${section.key}`} className="text-2xl font-bold text-slate-900 dark:text-slate-100">{section.label}</h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {devices.map((device) => (
              <DeviceCard
                key={device.id}
                device={device}
                isSelected={selectedDevices.some((item) => item.id === device.id)}
                onToggleCompare={toggleCompare}
              />
            ))}
          </div>
        </section>
      ))}

      {!isLoading && query && results.page < results.totalPages && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
          className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
        >
          {loadingMore ? "Loading…" : `Show more (${results.total - results.devices.length} left)`}
        </button>
      )}

      {!isLoading && query && results.total === 0 && !results.failed && (
        <Link to="/finder" className="font-semibold text-sky-700 underline underline-offset-4 dark:text-sky-300">Find a device by budget instead</Link>
      )}
    </div>
  );
};

export default SearchPage;

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FaArrowRight, FaArrowUp, FaExclamationTriangle, FaPlus } from "react-icons/fa";
import CompareTable from "./CompareComponents/CompareTable";
import Suitability from "./CompareComponents/Suitability";
import { buildMatchups, MATCHUP_FROM_YEAR } from "./CompareLogic/matchups";
import { useCompare } from "./context/useCompare";
import { getDevicesInRange, searchDevices } from "../../Api/deviceApi";
import SearchBar from "../../components/Global-components/SearchBar";
import DeviceImage from "../../components/DeviceImage";
import { getDeviceImageSrc } from "../../content/devicePhotos";
import { getDeviceSectionKey, getSectionMeta } from "../devices/deviceSections";
import { useAuth } from "../../context/useAuth";
import { saveComparison } from "../../Api/libraryApi";
import { getDeviceById, getSimilarDevices } from "../../services/deviceServices";
import { formatPrice, getDeviceName, getNameAmong, getVersion } from "../../utils/deviceSpecs";
import { usePageTitle } from "../../hooks/usePageTitle";
import { getSharedComparisonAction, parseSharedComparisonIds } from "../../utils/comparisonLink";

const getDeviceLabel = getDeviceName;

const Compare = () => {
  usePageTitle("Compare devices");
  const {
    selectedDevices,
    setComparedDevices,
    replaceComparedDeviceAt,
    removeComparedDeviceAt,
  } = useCompare();
  const [allDevices, setAllDevices] = useState([]);
  const [similarDevices, setSimilarDevices] = useState([]);
  const [matchups, setMatchups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pickerFailed, setPickerFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [queryForApi, setQueryForApi] = useState("");
  const [activeSlot, setActiveSlot] = useState(0);
  const [saveState, setSaveState] = useState("");
  const [shareReady, setShareReady] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const lastProcessedSharedParamRef = useRef(undefined);
  const pendingSharedLoadRef = useRef(false);
  const { isAuthenticated } = useAuth();

  const compareDevices = useMemo(() => selectedDevices.filter(Boolean), [selectedDevices]);
  const canCompare = compareDevices.length >= 2;
  const compareSlots = Array.from({ length: 3 }, (_, index) => compareDevices[index] || null);
  const selectedIds = useMemo(
    () => new Set(compareDevices.map((device) => device.id)),
    [compareDevices]
  );

  // Active category constraint based on current selection
  const activeSectionKey = useMemo(() => {
    if (compareDevices.length > 0) {
      return getDeviceSectionKey(compareDevices[0]);
    }
    return null;
  }, [compareDevices]);

  const activeSectionLabel = activeSectionKey ? getSectionMeta(activeSectionKey).label : null;

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setQueryForApi(query.trim()), 250);
    return () => window.clearTimeout(timeoutId);
  }, [query]);

  useEffect(() => {
    const rawIds = searchParams.get("devices");
    const previousRawIds = lastProcessedSharedParamRef.current;
    const action = getSharedComparisonAction(rawIds, previousRawIds);
    if (action === "unchanged") return;

    lastProcessedSharedParamRef.current = rawIds;

    if (action === "reset") {
      pendingSharedLoadRef.current = true;
      setSaveState("");
      setShareReady(false);
      setComparedDevices([]);
      return;
    }

    if (!rawIds) {
      setSaveState("");
      setShareReady(true);
      return;
    }

    let cancelled = false;
    let completed = false;
    pendingSharedLoadRef.current = true;
    setSaveState("");
    setShareReady(false);

    const loadSharedComparison = async () => {
      const ids = parseSharedComparisonIds(rawIds);
      if (!ids) {
        completed = true;
        setSaveState("This comparison link is invalid. Choose devices and share a new link.");
        setComparedDevices([]);
        pendingSharedLoadRef.current = false;
        setShareReady(true);
        return;
      }

      const devices = await Promise.all(ids.map((id) => getDeviceById(id)));
      if (cancelled) return;
      completed = true;
      const available = devices.filter(Boolean);
      setComparedDevices(available);
      if (available.length !== ids.length) {
        setSaveState("Some devices in this shared comparison are no longer available.");
      }
      pendingSharedLoadRef.current = false;
      setShareReady(true);
    };

    loadSharedComparison().catch(() => {
      if (!cancelled) {
        completed = true;
        setSaveState("Could not load the shared comparison. Please try again.");
        setComparedDevices([]);
        pendingSharedLoadRef.current = false;
        setShareReady(true);
      }
    });
    return () => {
      cancelled = true;
      if (!completed) {
        pendingSharedLoadRef.current = false;
        if (lastProcessedSharedParamRef.current === rawIds) {
          lastProcessedSharedParamRef.current = previousRawIds;
        }
      }
    };
  }, [searchParams, setComparedDevices]);

  useEffect(() => {
    if (
      !shareReady &&
      pendingSharedLoadRef.current &&
      !searchParams.get("devices") &&
      compareDevices.length === 0
    ) {
      pendingSharedLoadRef.current = false;
      setShareReady(true);
    }
  }, [compareDevices, searchParams, shareReady]);

  useEffect(() => {
    if (!shareReady || pendingSharedLoadRef.current) return;
    const next = new URLSearchParams(searchParams);
    if (compareDevices.length >= 2) next.set("devices", compareDevices.map((device) => device.id).join(","));
    else next.delete("devices");
    if (next.toString() !== searchParams.toString()) {
      lastProcessedSharedParamRef.current = next.get("devices");
      setSearchParams(next, { replace: true });
    }
  }, [compareDevices, searchParams, setSearchParams, shareReady]);

  useEffect(() => {
    let cancelled = false;
    const loadDevices = async () => {
      try {
        const { data } = await searchDevices({
          page: 1,
          limit: 100,
          category: activeSectionKey || "",
          q: queryForApi,
        });
        if (!cancelled) {
          setAllDevices(data);
          setPickerFailed(false);
        }
      } catch (error) {
        if (!cancelled && error.name !== "AbortError") {
          setAllDevices([]);
          setPickerFailed(true);
          console.error("Failed to fetch devices", error.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadDevices();
    return () => { cancelled = true; };
  }, [activeSectionKey, queryForApi]);

  const filteredDevices = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const activeDevice = compareSlots[activeSlot];

    const available = allDevices.filter((device) => {
      if (activeDevice?.id === device.id) {
        return true;
      }

      // If a category is locked in, only show devices of the same category
      if (activeSectionKey && getDeviceSectionKey(device) !== activeSectionKey) {
        return false;
      }

      return !selectedIds.has(device.id);
    });

    return available
      .filter((device) => {
        const searchText = `${device.brand || ""} ${device.model || ""}`.toLowerCase();
        return words.every((word) => searchText.includes(word));
      })
      .slice(0, 8);
  }, [activeSectionKey, activeSlot, allDevices, compareSlots, query, selectedIds]);

  const suggestions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return [];

    const validDevices = (filteredDevices || []).filter(
      (device) =>
        device !== null &&
        typeof device === "object" &&
        (device.brand ? device.brand : "Unknown Brand") !== undefined &&
        device.model !== undefined
    );

    return validDevices.map((device) => ({
      id: device.id,
      label: [getDeviceLabel(device), getVersion(device)].filter(Boolean).join(" · "),
      value: getDeviceLabel(device),
    }));
  }, [filteredDevices, query]);

  // Close in price and specs to the first pick, from the same endpoint as the device page.
  const firstPickId = compareDevices[0]?.id;
  useEffect(() => {
    if (!firstPickId) {
      setSimilarDevices([]);
      return undefined;
    }
    let cancelled = false;
    getSimilarDevices(firstPickId)
      .then((devices) => { if (!cancelled) setSimilarDevices(devices); })
      .catch(() => { if (!cancelled) setSimilarDevices([]); });
    return () => { cancelled = true; };
  }, [firstPickId]);

  const suggestedDevices = compareDevices.length < 3
    ? similarDevices.filter((device) => !selectedIds.has(device.id)).slice(0, 3)
    : [];

  const matchupSectionKey = activeSectionKey || "phones";
  useEffect(() => {
    let cancelled = false;
    getDevicesInRange({ category: matchupSectionKey, minYear: MATCHUP_FROM_YEAR[matchupSectionKey] })
      .then((devices) => { if (!cancelled) setMatchups(buildMatchups(devices, matchupSectionKey)); })
      .catch(() => { if (!cancelled) setMatchups([]); });
    return () => { cancelled = true; };
  }, [matchupSectionKey]);

  const handleDevicePick = (device) => {
    replaceComparedDeviceAt(activeSlot, device);
    setQuery("");

    const nextEmptySlot = compareSlots.findIndex((slot, index) => !slot && index !== activeSlot);
    if (nextEmptySlot !== -1) {
      setActiveSlot(nextEmptySlot);
    }
  };

  const handleSaveComparison = async () => {
    if (!isAuthenticated) { setSaveState("Sign in to save comparisons."); return; }
    try {
      await saveComparison({ name: compareDevices.map((device) => getNameAmong(device, compareDevices)).join(" vs "), deviceIds: compareDevices.map((device) => device.id) });
      setSaveState("Saved to your library.");
    } catch (error) { setSaveState(error.message); }
  };

  const handleShareComparison = async () => {
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set("devices", compareDevices.map((device) => device.id).join(","));
    try {
      await navigator.clipboard.writeText(shareUrl.toString());
      setSaveState("Comparison link copied.");
    } catch {
      setSaveState(shareUrl.toString());
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Comparison Results Section at the TOP */}
      <section id="compare-results" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="h-8 w-1 rounded-full bg-orange-500" />
              <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
                Comparison Results
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {canCompare
                ? `Comparing ${compareDevices.length} ${activeSectionLabel || "devices"} side by side.`
                : compareDevices.length === 1
                  ? `1 ${activeSectionLabel?.replace(/s$/i, "") || "device"} selected. Add at least one more to compare.`
                  : "Select at least two devices below of the same category to unlock side-by-side comparisons."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={!canCompare} onClick={handleShareComparison} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-200 dark:hover:text-sky-300">Share link</button>
            <button type="button" disabled={!canCompare} onClick={handleSaveComparison} className="rounded-lg border border-sky-400/40 bg-sky-400/10 px-3 py-2 text-sm font-semibold text-sky-700 transition hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-300">Save comparison</button>
            <a
              href="#device-selector"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("device-selector")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-sky-700 transition hover:text-sky-600 dark:text-sky-400"
            >
              Add / Change devices <FaArrowRight className="text-xs" />
            </a>
          </div>
        </div>
        {saveState && <p className="text-sm font-medium text-sky-700 dark:text-sky-300">{saveState}</p>}

        {loading ? (
          <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-700/60" />
            <div className="mt-4 space-y-3">
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        ) : (
          <>
            {canCompare && <Suitability devices={compareDevices} />}
            <CompareTable />
          </>
        )}
      </section>

      {/* 2. Device Selection & Search Section */}
      <section
        id="device-selector"
        className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_18px_60px_-45px_rgba(15,23,42,0.45)] dark:border-slate-700 dark:bg-slate-800/50"
      >
        <div className="border-b border-slate-200/80 px-6 py-6 dark:border-slate-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Select devices to compare</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {activeSectionLabel
                  ? `Currently comparing ${activeSectionLabel}. All devices must belong to the ${activeSectionLabel} category.`
                  : "Pick up to three devices from the same category to compare."}
              </p>
            </div>
            {activeSectionLabel && (
              <span className="inline-flex items-center self-start rounded-full bg-sky-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-400/20 dark:bg-sky-400/10 dark:text-sky-300">
                Category: {activeSectionLabel}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-10 px-6 py-7 md:px-7">
          <section>
            <div className="rounded-[22px] border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/40">
              <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
                {compareSlots.map((device, index) => (
                  <React.Fragment key={index}>
                    <div
                      className={`relative flex min-h-20 items-center justify-between rounded-2xl border px-4 py-4 text-left transition ${
                        activeSlot === index
                          ? "border-sky-400/60 bg-white shadow-sm dark:border-sky-400/40 dark:bg-slate-800"
                          : "border-slate-200 bg-white/90 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/70"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                          {`Slot ${index + 1}`}
                        </p>
                        <button
                          type="button"
                          aria-pressed={activeSlot === index}
                          onClick={() => setActiveSlot(index)}
                          className="mt-1 block max-w-full truncate text-left text-base font-semibold text-slate-900 after:absolute after:inset-0 after:rounded-2xl dark:text-slate-100"
                        >
                          {device ? getDeviceLabel(device) : "Select a product"}
                        </button>
                        {device && (
                          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {[getVersion(device), formatPrice(device.price)].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>

                      {device ? (
                        <button
                          type="button"
                          aria-label={`Remove ${getDeviceLabel(device)} from slot ${index + 1}`}
                          onClick={() => removeComparedDeviceAt(index)}
                          className="relative z-10 ml-3 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                        >
                          Remove
                        </button>
                      ) : (
                        <span className="ml-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                          <FaPlus className="text-sm" />
                        </span>
                      )}
                    </div>

                    {index < compareSlots.length - 1 && (
                      <div className="hidden items-center justify-center md:flex">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-950 text-sm font-bold text-white dark:bg-slate-100 dark:text-slate-950">
                          VS
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>

              <div className="mt-5 flex flex-col gap-4">
                <SearchBar
                  value={query}
                  onChange={setQuery}
                  onSuggestionSelect={(_, suggestion) => {
                    // By id, because versions of one model share a name.
                    const picked = filteredDevices.find((device) => device.id === suggestion.id);
                    if (picked) handleDevicePick(picked);
                  }}
                  suggestions={suggestions}
                  placeholder={`Search a ${activeSectionLabel?.replace(/s$/i, "") || "device"} for slot ${activeSlot + 1}`}
                />

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {filteredDevices.length > 0 ? (
                    filteredDevices.map((device) => (
                      <button
                        key={device.id}
                        type="button"
                        onClick={() => handleDevicePick(device)}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-sky-400/50 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-sky-400/40 dark:hover:bg-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {getDeviceLabel(device)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {[getVersion(device), formatPrice(device.price)].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <span className="ml-3 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                          Add
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {pickerFailed
                        ? "Could not load devices. Check your connection and search again."
                        : `No matching ${activeSectionLabel || "devices"} found for this slot.`}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-col items-center gap-3">
                <button
                  type="button"
                  disabled={!canCompare}
                  onClick={() => {
                    document.getElementById("compare-results")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="inline-flex items-center justify-center gap-2 w-full max-w-md rounded-2xl bg-slate-300 px-6 py-4 text-xl font-bold text-slate-700 transition enabled:bg-slate-800 enabled:text-white enabled:hover:bg-slate-900 dark:bg-slate-700 dark:text-slate-200 dark:enabled:bg-slate-100 dark:enabled:text-slate-950 disabled:cursor-not-allowed"
                >
                  <FaArrowUp className="text-base" /> View Comparison at Top
                </button>
                <Link
                  to="/devices"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-sky-700 transition hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200"
                >
                  Browse all devices <FaArrowRight className="text-xs" />
                </Link>
              </div>
            </div>
          </section>

          {suggestedDevices.length > 0 && <section>
            <div className="mb-5 flex items-center gap-4">
              <span className="h-10 w-1 rounded-full bg-orange-500" />
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                Close to the {getDeviceLabel(compareDevices[0])}
              </h3>
            </div>

            <div className="grid overflow-hidden rounded-[22px] border border-slate-200 bg-white md:grid-cols-3 dark:border-slate-700 dark:bg-slate-900/20">
              {suggestedDevices.map((device) => (
                <button
                  key={device.id}
                  type="button"
                  onClick={() => handleDevicePick(device)}
                  className="flex items-center gap-4 border-b border-slate-200 px-5 py-5 text-left transition hover:bg-slate-50 md:border-b-0 md:border-r last:border-b-0 last:border-r-0 dark:border-slate-700 dark:hover:bg-slate-800/50"
                >
                  <div className="h-24 w-20 shrink-0">
                    <DeviceImage
                      src={getDeviceImageSrc(device)}
                      sectionKey={getDeviceSectionKey(device)}
                      alt={getDeviceLabel(device)}
                      variant="compare"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                      {getDeviceLabel(device)}
                    </p>
                    <div className="mt-3 inline-flex items-center gap-3 text-slate-500 dark:text-slate-400">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                        <FaPlus className="text-sm" />
                      </span>
                      <span className="text-base font-medium">Add to Compare</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>}
        </div>
      </section>

      {/* 3. Comparisons to try */}
      {matchups.length > 0 && <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_60px_-45px_rgba(15,23,42,0.45)] dark:border-slate-700 dark:bg-slate-800/50">
        <div className="mb-5 flex items-center gap-4">
          <span className="h-10 w-1 rounded-full bg-orange-500" />
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Comparisons to try</h2>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {matchups.map(({ devices: [leftDevice, rightDevice], reason }) => (
            <button
              key={`${leftDevice.id}-${rightDevice.id}`}
              type="button"
              onClick={() => {
                setComparedDevices([leftDevice, rightDevice]);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="rounded-[22px] border border-slate-200 bg-white px-5 py-5 text-left transition hover:border-sky-400/40 hover:shadow-md dark:border-slate-700 dark:bg-slate-900/20 dark:hover:border-sky-400/30"
            >
              <span className="mb-4 block text-sm font-semibold text-slate-500 dark:text-slate-400">{reason}</span>
              <span className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="h-20 w-16 shrink-0">
                  <DeviceImage
                    src={getDeviceImageSrc(leftDevice)}
                    sectionKey={getDeviceSectionKey(leftDevice)}
                    alt={getDeviceLabel(leftDevice)}
                    variant="compare"
                  />
                </div>
                <p className="text-xl font-semibold leading-snug text-slate-900 dark:text-slate-100">
                  {getDeviceLabel(leftDevice)}
                </p>
              </div>

              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-950 text-lg font-bold text-white dark:bg-slate-100 dark:text-slate-950">
                VS
              </span>

              <div className="flex items-center gap-4 sm:justify-end">
                <div className="h-20 w-16 shrink-0">
                  <DeviceImage
                    src={getDeviceImageSrc(rightDevice)}
                    sectionKey={getDeviceSectionKey(rightDevice)}
                    alt={getDeviceLabel(rightDevice)}
                    variant="compare"
                  />
                </div>
                <p className="text-xl font-semibold leading-snug text-slate-900 dark:text-slate-100">
                  {getDeviceLabel(rightDevice)}
                </p>
              </div>
              </span>
            </button>
          ))}
        </div>
      </section>}
    </div>
  );
};

export default Compare;

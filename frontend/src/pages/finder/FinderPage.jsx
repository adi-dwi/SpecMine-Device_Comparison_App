import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiArrowRight, FiCheck, FiMinus } from "react-icons/fi";
import PageIntro from "../../components/Global-components/PageIntro";
import { getDevicesInRange } from "../../Api/deviceApi";
import { useCompare } from "../compare/context/useCompare";
import { usePageTitle } from "../../hooks/usePageTitle";
import { CHECKED_CHIP_PHONES } from "../../content/checkedChipPhones";
import { formatPrice, getDeviceName, getLaunchYear, isRecorded } from "../../utils/deviceSpecs";
import {
  FINDER_BUDGETS, FINDER_CATEGORIES, FINDER_YEARS, MAX_NEEDS, SPEED_FROM_YEAR, SPEED_MAX_PRICE, buildFinderPath, getNeedsFor,
  rankDevices, readFinderParams, toggleNeed,
} from "./finderLogic";

const PAGE_SIZE = 10;

const PLATFORMS = [
  { key: "any", label: "Either" },
  { key: "android", label: "Android" },
  { key: "apple", label: "Apple" },
];

const chipClass = (active) =>
  `rounded-full border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
    active
      ? "border-sky-500 bg-sky-500 text-slate-950"
      : "border-slate-300 bg-white text-slate-700 enabled:hover:border-sky-400 enabled:hover:text-sky-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:enabled:hover:text-sky-300"
  }`;

const Question = ({ title, hint, children }) => (
  <fieldset>
    <legend className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</legend>
    {hint && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{hint}</p>}
    <div className="mt-3 flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

const Choice = ({ active, onClick, children, disabled }) => (
  <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick} className={chipClass(active)}>
    {children}
  </button>
);

const ResultCard = ({ entry, rank, isSelected, onToggleCompare }) => {
  const { device, reasons, gaps } = entry;
  const details = [
    getLaunchYear(device),
    isRecorded(device.ram) && `${device.ram} RAM`,
    isRecorded(device.storage) && device.storage,
  ].filter(Boolean);

  return (
    <li className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/60 sm:flex-row sm:items-start">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-lg font-black text-sky-700 dark:bg-slate-700 dark:text-sky-300">
        {rank}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-xl font-bold text-slate-900 dark:text-slate-50">
          <Link to={`/devices/${device.id}`} className="hover:text-sky-600 dark:hover:text-sky-300">{getDeviceName(device)}</Link>
        </h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{details.join(" · ")}</p>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
          {reasons.map((reason) => (
            <li key={reason.key} className="flex items-start gap-2">
              <FiCheck className="mt-0.5 shrink-0 text-sky-700 dark:text-sky-300" />
              <span>{reason.text}</span>
            </li>
          ))}
          {gaps.map((label) => (
            <li key={label} className="flex items-start gap-2 text-slate-500 dark:text-slate-400">
              <FiMinus className="mt-0.5 shrink-0" />
              <span>{label}: not enough data recorded</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex shrink-0 flex-col gap-3 sm:w-44 sm:text-right">
        <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{formatPrice(device.price)}</p>
        <button
          type="button"
          onClick={() => onToggleCompare(device)}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            isSelected
              ? "bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
              : "bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
          }`}
        >
          {isSelected ? "Remove from Compare" : "Add to Compare"}
        </button>
      </div>
    </li>
  );
};

const SpeedCoverage = ({ leftOutCount }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
    <p>
      Speed covers only {CHECKED_CHIP_PHONES.length} phones: those launched in {SPEED_FROM_YEAR} or later, listed at up
      to {formatPrice(SPEED_MAX_PRICE)}, whose chip we checked. We used the maker's page, except for the POCO M6 Pro, where we used its Flipkart listing.
      {leftOutCount > 0 && ` ${leftOutCount} other ${leftOutCount === 1 ? "model that fits" : "models that fit"} your choices ${leftOutCount === 1 ? "is" : "are"} left out, and some of those may be faster.`}
    </p>
    <details className="mt-2">
      <summary className="cursor-pointer font-semibold text-sky-700 dark:text-sky-300">See the phones it covers</summary>
      <p className="mt-2 text-slate-600 dark:text-slate-300">{CHECKED_CHIP_PHONES.join(", ")}.</p>
    </details>
  </div>
);

const FinderPage = () => {
  usePageTitle("Find a device");
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedDevices, toggleCompare } = useCompare();
  const choice = useMemo(() => readFinderParams(searchParams), [searchParams]);
  const { category, budget, from, platform, needs } = choice;
  const [catalog, setCatalog] = useState({ key: "", devices: [], failed: false });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [retryCount, setRetryCount] = useState(0);

  const hasNeeds = needs.length > 0;
  const catalogKey = `${category}|${budget ?? ""}|${from ?? ""}`;

  useEffect(() => {
    if (!hasNeeds) return undefined;
    let cancelled = false;
    getDevicesInRange({ category, maxPrice: budget, minYear: from })
      .then((devices) => { if (!cancelled) setCatalog({ key: catalogKey, devices, failed: false }); })
      .catch(() => { if (!cancelled) setCatalog({ key: catalogKey, devices: [], failed: true }); });
    return () => { cancelled = true; };
  }, [hasNeeds, category, budget, from, catalogKey, retryCount]);

  const update = (changes) => {
    setVisibleCount(PAGE_SIZE);
    setSearchParams(buildFinderPath({ ...choice, ...changes }).split("?")[1], { replace: true, preventScrollReset: true });
  };

  const isLoading = hasNeeds && catalog.key !== catalogKey;
  const { results, modelCount, leftOutCount } = useMemo(
    () => (hasNeeds && !isLoading ? rankDevices(catalog.devices, { needs, platform }) : { results: [], modelCount: 0, leftOutCount: 0 }),
    [catalog.devices, hasNeeds, isLoading, needs, platform]
  );
  const { plural } = FINDER_CATEGORIES.find((item) => item.key === category);
  const budgets = FINDER_BUDGETS[category];
  const budgetOptions = budget && !budgets.includes(budget) ? [...budgets, budget].sort((a, b) => a - b) : budgets;

  return (
    <div className="space-y-8">
      <PageIntro title="Device finder">
        Tell us your budget and what matters most. We rank every model that fits and show you why it made the list.
      </PageIntro>

      <section aria-label="Your needs" className="space-y-7 rounded-[30px] border border-slate-200/80 bg-white/90 p-6 shadow-[0_18px_60px_-45px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900/70 md:p-8">
        <Question title="What are you looking for?">
          {FINDER_CATEGORIES.map((item) => (
            <Choice key={item.key} active={category === item.key} onClick={() => update({ category: item.key, budget: null })}>
              {item.label}
            </Choice>
          ))}
        </Question>

        <Question title="What's the most you want to spend?">
          <Choice active={!budget} onClick={() => update({ budget: null })}>Any budget</Choice>
          {budgetOptions.map((amount) => (
            <Choice key={amount} active={budget === amount} onClick={() => update({ budget: amount })}>
              {formatPrice(amount)}
            </Choice>
          ))}
        </Question>

        <Question title="What matters most?" hint={`Pick up to ${MAX_NEEDS}. They count equally.`}>
          {getNeedsFor(category).map((need) => {
            const active = needs.includes(need.key);
            return (
              <Choice
                key={need.key}
                active={active}
                disabled={!active && toggleNeed(needs, need.key).includes(need.key) === false}
                onClick={() => update({ needs: toggleNeed(needs, need.key) })}
              >
                {need.label}
              </Choice>
            );
          })}
        </Question>

        <div className="grid gap-7 md:grid-cols-2">
          <Question title="Which system?">
            {PLATFORMS.map((item) => (
              <Choice key={item.key} active={platform === item.key} onClick={() => update({ platform: item.key })}>
                {item.label}
              </Choice>
            ))}
          </Question>
          <Question title="How new should it be?">
            <Choice active={!from} onClick={() => update({ from: null })}>Any year</Choice>
            {FINDER_YEARS.map((year) => (
              <Choice key={year} active={from === year} onClick={() => update({ from: year })}>
                {year} or later
              </Choice>
            ))}
          </Question>
        </div>
      </section>

      <section aria-labelledby="finder-results-heading" className="space-y-5">
        <div aria-live="polite">
          <h2 id="finder-results-heading" className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-50">
            Your shortlist
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {!hasNeeds
              ? "Pick at least one thing that matters to you, and your shortlist appears here."
              : isLoading
                ? "Checking the catalog…"
                : catalog.failed
                  ? "We couldn't load the catalog."
                  : modelCount === 0
                    ? needs.includes("speed") && leftOutCount > 0
                      ? "None of the phones we can rank by speed fit these choices."
                      : `No ${plural} fit these choices. Try a higher budget or an earlier year.`
                    : `Best matches first, from ${modelCount} ${modelCount === 1 ? "model" : "models"} that fit.`}
          </p>
        </div>

        {needs.includes("speed") && !isLoading && !catalog.failed && <SpeedCoverage leftOutCount={leftOutCount} />}

        {catalog.failed && !isLoading && hasNeeds && (
          <button
            type="button"
            onClick={() => { setCatalog({ key: "", devices: [], failed: false }); setRetryCount((count) => count + 1); }}
            className="rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white hover:bg-sky-700"
          >
            Try again
          </button>
        )}

        {results.length > 0 && (
          <ol className="space-y-4">
            {results.slice(0, visibleCount).map((entry, index) => (
              <ResultCard
                key={entry.device.id}
                entry={entry}
                rank={index + 1}
                isSelected={selectedDevices.some((item) => item.id === entry.device.id)}
                onToggleCompare={toggleCompare}
              />
            ))}
          </ol>
        )}

        <div className="flex flex-wrap gap-3">
          {results.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
            >
              Show more
            </button>
          )}
          {selectedDevices.length >= 2 && (
            <Link to="/compare" className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400">
              Compare your {selectedDevices.length} picks <FiArrowRight />
            </Link>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white/80 p-6 text-sm leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">How the ranking works</h2>
        <p className="mt-2 max-w-3xl">
          Each model is placed against the others that fit your budget, using the specs in our catalog. Speed goes by the
          class of the chip, from entry-level to high-end, not by tests we ran, so phones in the same class can still differ. We
          don't rank cameras, because a megapixel count doesn't tell you how photos turn out. Confirm the specs on the maker's
          page before you pay. <Link to="/about" className="font-semibold text-sky-700 underline underline-offset-4 dark:text-sky-300">More about our data</Link>
        </p>
      </section>
    </div>
  );
};

export default FinderPage;

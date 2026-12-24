import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PageIntro from "../../components/Global-components/PageIntro";
import Spinner from "../../components/Global-components/Spinner";
import { getDeviceBrands, getDevicesInRange } from "../../Api/deviceApi";
import { getGuide } from "../../content/guides";
import { usePageTitle } from "../../hooks/usePageTitle";
import { getBrandSlug } from "../../utils/brands";
import { formatPrice, getDeviceName, getLaunchYear, getPrice } from "../../utils/deviceSpecs";
import NotFound from "../NotFound";
import { useCompare } from "../compare/context/useCompare";
import DeviceCard from "../devices/DeviceCard";
import { DEVICE_SECTIONS, getDeviceSectionKey } from "../devices/deviceSections";
import { BRAND_SORTS, getBrandModels, getStandouts, isInPriceGroup, PRICE_GROUPS, sortModels } from "./brandLogic";

const PAGE_SIZE = 24;
const LOADING = { slug: null, name: "", devices: [], status: "loading" };

const chipClass = (isActive) =>
  `rounded-full border px-4 py-2 text-sm font-semibold transition ${
    isActive
      ? "border-sky-500 bg-sky-500/10 text-sky-700 dark:border-sky-400 dark:text-sky-200"
      : "border-slate-300 bg-white text-slate-700 hover:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
  }`;

const BrandPage = () => {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedDevices, toggleCompare } = useCompare();
  const [brand, setBrand] = useState(LOADING);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    const loadBrand = async () => {
      const name = (await getDeviceBrands()).find((item) => getBrandSlug(item) === slug);
      const devices = name ? await getDevicesInRange({ brand: name }) : [];
      if (!cancelled) setBrand({ slug, name: name ?? "", devices, status: name ? "ready" : "missing" });
    };
    loadBrand().catch(() => { if (!cancelled) setBrand({ ...LOADING, slug, status: "failed" }); });
    return () => { cancelled = true; };
  }, [slug]);

  const status = brand.slug === slug ? brand.status : "loading";
  usePageTitle(status === "ready" ? brand.name : undefined);

  const sections = useMemo(() => {
    const keys = new Set(brand.devices.map(getDeviceSectionKey));
    return DEVICE_SECTIONS.filter(({ key }) => keys.has(key));
  }, [brand.devices]);
  const section = sections.find(({ key }) => key === searchParams.get("category")) ?? sections[0];
  const models = useMemo(
    () => getBrandModels(brand.devices.filter((device) => getDeviceSectionKey(device) === section?.key)),
    [brand.devices, section]
  );
  const standouts = useMemo(() => getStandouts(models), [models]);

  if (status === "loading") return <Spinner loading />;
  if (status === "missing") return <NotFound />;
  if (status === "failed" || !section) {
    return <p role="alert" className="text-slate-700 dark:text-slate-200">We couldn't load this brand. Please reload the page.</p>;
  }

  const priceGroups = PRICE_GROUPS
    .map((group) => ({ ...group, count: models.filter((device) => isInPriceGroup(device, group)).length }))
    .filter(({ count }) => count > 0);
  const priceGroup = priceGroups.find(({ key }) => key === searchParams.get("price"));
  const sort = BRAND_SORTS.find(({ key }) => key === searchParams.get("sort"))?.key ?? "newest";
  const shown = sortModels(priceGroup ? models.filter((device) => isInPriceGroup(device, priceGroup)) : models, sort);

  const prices = models.map(getPrice).filter((price) => price !== null);
  const years = models.map(getLaunchYear).filter((year) => year !== null);
  const facts = [
    { label: section.label, value: `${models.length} ${models.length === 1 ? "model" : "models"}` },
    prices.length > 0 && { label: "Starting prices", value: prices.length === 1 ? formatPrice(prices[0]) : `${formatPrice(Math.min(...prices))} to ${formatPrice(Math.max(...prices))}` },
    years.length > 0 && { label: "Newest launch", value: Math.max(...years) },
  ].filter(Boolean);
  const guide = getGuide(section.key);

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "category") next.delete("price");
    setVisibleCount(PAGE_SIZE);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <Link to="/brands" className="text-sm font-semibold text-sky-700 underline underline-offset-4 dark:text-sky-300">All brands</Link>
        <PageIntro title={brand.name} />
        {sections.length > 1 && (
          <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
            {sections.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={key === section.key} onClick={() => setParam("category", key)} className={chipClass(key === section.key)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <dl className="grid gap-4 sm:grid-cols-3">
          {facts.map(({ label, value }) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/70">
              <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {standouts && (
        <section aria-labelledby="standouts-heading">
          <h2 id="standouts-heading" className="text-2xl font-bold text-slate-900 dark:text-slate-100">Where to start</h2>
          <p className="mt-1 text-slate-600 dark:text-slate-400">From {brand.name}'s {section.label.toLowerCase()} launched in {standouts.since} or later.</p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {standouts.items.map(({ key, label, device, detail }) => (
              <li key={key}>
                <Link to={`/devices/${device.id}`} className="block h-full rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-sky-400/70 dark:border-slate-700/70 dark:bg-slate-800/70">
                  <span className="block text-sm text-slate-500 dark:text-slate-400">{label}</span>
                  <span className="mt-1 block text-lg font-semibold text-slate-900 dark:text-slate-100">{getDeviceName(device)}</span>
                  <span className="mt-1 block text-sm font-semibold text-sky-700 dark:text-sky-300">{detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="models-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="models-heading" className="text-2xl font-bold text-slate-900 dark:text-slate-100">All {section.label.toLowerCase()}</h2>
            <p className="mt-1 text-slate-600 dark:text-slate-400">Each model is listed once, at its cheapest version.</p>
          </div>
          {models.length > 1 && (
            <label className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Sort by
              <select
                value={sort}
                onChange={(event) => setParam("sort", event.target.value === "newest" ? "" : event.target.value)}
                className="ml-3 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {BRAND_SORTS.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          )}
        </div>

        {priceGroups.length > 1 && (
          <div role="group" aria-label="Price" className="mt-5 flex flex-wrap gap-2">
            <button type="button" aria-pressed={!priceGroup} onClick={() => setParam("price", "")} className={chipClass(!priceGroup)}>Any price</button>
            {priceGroups.map(({ key, label, count }) => (
              <button key={key} type="button" aria-pressed={key === priceGroup?.key} onClick={() => setParam("price", key)} className={chipClass(key === priceGroup?.key)}>
                {label} ({count})
              </button>
            ))}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shown.slice(0, visibleCount).map((device) => (
            <DeviceCard
              key={device.id}
              device={device}
              isSelected={selectedDevices.some((item) => item.id === device.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
        {shown.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="mt-6 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
          >
            Show more ({shown.length - visibleCount} left)
          </button>
        )}
      </section>

      <p className="flex flex-wrap gap-x-6 gap-y-2 font-semibold text-sky-700 dark:text-sky-300">
        {guide && <Link to={`/guides/${guide.slug}`} className="underline underline-offset-4">{guide.title}</Link>}
        <Link to="/compare" className="underline underline-offset-4">Compare devices</Link>
      </p>
    </div>
  );
};

export default BrandPage;

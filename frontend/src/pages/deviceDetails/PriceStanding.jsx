import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getDevicesInRange } from "../../Api/deviceApi";
import { formatPrice } from "../../utils/deviceSpecs";
import { getDeviceSectionKey, getSectionMeta } from "../devices/deviceSections";
import { PRICE_RANGE, getPriceBand, getPriceStanding } from "./priceComparison.js";

const verdictStyle = {
  strong: { bar: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300" },
  weak: { bar: "bg-amber-500", text: "text-amber-700 dark:text-amber-300" },
};
const neutralStyle = { bar: "bg-sky-500", text: "text-slate-600 dark:text-slate-300" };

const joinWords = (words) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

const summarise = (rows) => {
  const list = (verdict) => joinWords(rows.filter((row) => row.verdict === verdict).map((row) => row.label.replace(/^(?!RAM)./, (char) => char.toLowerCase())));
  const strong = list("strong");
  const weak = list("weak");
  if (strong && weak) return `Ahead for its price on ${strong}. Behind on ${weak}.`;
  if (strong) return `Ahead for its price on ${strong}.`;
  if (weak) return `Behind for its price on ${weak}.`;
  return "About average for its price on the specs we record.";
};

const PriceStanding = ({ device }) => {
  const [nearby, setNearby] = useState({ id: null, devices: [] });
  const sectionKey = getDeviceSectionKey(device);
  const band = useMemo(() => getPriceBand(device), [device]);

  useEffect(() => {
    if (!band) return undefined;
    let cancelled = false;
    getDevicesInRange({ category: sectionKey, minPrice: band.min, maxPrice: band.max })
      .then((devices) => { if (!cancelled) setNearby({ id: device.id, devices }); })
      .catch((error) => console.error("Failed to fetch devices at a similar price", error.message));
    return () => { cancelled = true; };
  }, [band, device.id, sectionKey]);

  const standing = useMemo(
    () => (nearby.id === device.id ? getPriceStanding(device, nearby.devices) : null),
    [device, nearby]
  );

  if (!standing) return null;

  const sectionLabel = getSectionMeta(sectionKey).label.toLowerCase();

  return (
    <section aria-labelledby="price-standing-heading" className="rounded-[34px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_60px_-45px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900/70 md:p-8">
      <h2 id="price-standing-heading" className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-50">
        How it compares at this price
      </h2>
      <p className="mt-2 text-lg text-slate-800 dark:text-slate-100">{summarise(standing.rows)}</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Against {standing.peerCount} other {sectionLabel} priced within {PRICE_RANGE * 100}%, from {formatPrice(band.min)} to {formatPrice(band.max)}.
      </p>

      <ul className="mt-6 space-y-5">
        {standing.rows.map((row) => {
          const style = verdictStyle[row.verdict] || neutralStyle;
          return (
            <li key={row.key} className="grid gap-2 md:grid-cols-[170px_minmax(0,1fr)_250px] md:items-center md:gap-5">
              <p className="text-sm">
                <span className="block font-semibold text-slate-900 dark:text-slate-100">{row.label}</span>
                <span className="text-slate-500 dark:text-slate-400">{row.value}</span>
              </p>
              <div aria-hidden="true" className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-700">
                <span
                  className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-white dark:ring-slate-900 ${style.bar}`}
                  style={{ left: `${Math.min(98, Math.max(2, row.position * 100))}%` }}
                />
              </div>
              <p className={`text-sm font-medium ${style.text}`}>{row.summary}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
        Dots further right are better, except for screen size, where right only means bigger.{" "}
        <Link to="/about" className="font-semibold text-sky-700 underline underline-offset-4 dark:text-sky-300">How we compare</Link>
      </p>
    </section>
  );
};

export default PriceStanding;

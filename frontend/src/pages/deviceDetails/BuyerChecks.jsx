import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import { getGuideForSection } from "../../content/guides";
import { getBuyerChecks } from "./priceComparison.js";

const linkClass = "font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200";

const BuyerChecks = ({ device, sectionKey }) => {
  const checks = getBuyerChecks(device, sectionKey, new Date().getFullYear());
  const guide = getGuideForSection(sectionKey);

  return (
    <section aria-labelledby="buyer-checks-heading" className="rounded-[34px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_60px_-45px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900/70 md:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="buyer-checks-heading" className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-50">
          Check before you buy
        </h2>
        {guide && (
          <Link to={`/guides/${guide.slug}`} className={`inline-flex items-center gap-2 text-sm ${linkClass}`}>
            {guide.title} <FiArrowRight />
          </Link>
        )}
      </div>
      <ul className="mt-5 grid gap-x-10 gap-y-5 md:grid-cols-2">
        {checks.map((check) => (
          <li key={check.title}>
            <h3 className="font-bold text-slate-900 dark:text-slate-100">{check.title}</h3>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {check.text}{" "}
              {check.term && <Link to={`/specs#${check.term}`} className={linkClass}>What it means</Link>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default BuyerChecks;

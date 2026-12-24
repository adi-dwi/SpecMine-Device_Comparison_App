import React from "react";
import { Link } from "react-router-dom";
import { getGuide } from "../../content/guides";
import { getBrandPath } from "../../utils/brands";
import { formatPrice } from "../../utils/deviceSpecs";
import { FINDER_BUDGETS } from "../finder/finderLogic";

const linkClass = "font-semibold text-sky-700 underline underline-offset-4 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200";

/** Quick ways into a category: by price, by brand, or by reading up first. */
const CategoryShortcuts = ({ sectionKey, brands, maxPrice, onPickMaxPrice }) => {
  const budgets = FINDER_BUDGETS[sectionKey]?.slice(0, 6) ?? [];
  const guide = getGuide(sectionKey);

  return (
    <div className="space-y-4 text-sm">
      {budgets.length > 0 && (
        <div role="group" aria-label="Quick price limits" className="flex flex-wrap gap-2">
          {budgets.map((budget) => {
            const isActive = String(budget) === maxPrice;
            return (
              <button
                key={budget}
                type="button"
                aria-pressed={isActive}
                onClick={() => onPickMaxPrice(isActive ? "" : budget)}
                className={`rounded-full border px-4 py-2 font-semibold transition ${
                  isActive
                    ? "border-sky-500 bg-sky-500/10 text-sky-700 dark:border-sky-400 dark:text-sky-200"
                    : "border-slate-300 bg-white text-slate-700 hover:border-sky-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                Under {formatPrice(budget)}
              </button>
            );
          })}
        </div>
      )}
      {brands.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-2 text-slate-600 dark:text-slate-400">
          <span>Brand pages:</span>
          {brands.map((brand) => (
            <Link key={brand} to={getBrandPath(brand, sectionKey)} className="font-semibold text-slate-800 hover:text-sky-700 dark:text-slate-200 dark:hover:text-sky-300">
              {brand}
            </Link>
          ))}
        </p>
      )}
      <p className="flex flex-wrap gap-x-5 gap-y-2">
        {guide && <Link to={`/guides/${guide.slug}`} className={linkClass}>{guide.title}</Link>}
        {budgets.length > 0 && <Link to={sectionKey === "tablets" ? "/finder?category=tablets" : "/finder"} className={linkClass}>Get a shortlist for your budget</Link>}
      </p>
    </div>
  );
};

export default CategoryShortcuts;

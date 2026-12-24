import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageIntro from "../../components/Global-components/PageIntro";
import { getDeviceBrands } from "../../Api/deviceApi";
import { usePageTitle } from "../../hooks/usePageTitle";
import { getBrandPath, mergeBrands } from "../../utils/brands";
import { DEVICE_SECTIONS, getSectionMeta } from "../devices/deviceSections";

const BrandsPage = () => {
  usePageTitle("Brands");
  const [brands, setBrands] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all(DEVICE_SECTIONS.map(async ({ key }) => [key, await getDeviceBrands(key)]))
      .then((brandsBySection) => { if (!cancelled) setBrands(mergeBrands(brandsBySection)); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="space-y-8">
      <PageIntro title="Brands">
        Pick a maker to see everything we have from it, newest first, and where its prices sit.
      </PageIntro>
      {!brands && (
        <p role="status" className="text-slate-600 dark:text-slate-300">
          {failed ? "We couldn't load the brands. Please reload the page." : "Loading brands…"}
        </p>
      )}
      {brands && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {brands.map(({ slug, name, sections }) => (
            <li key={slug} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-800/70">
              <h2 className="text-xl font-bold">
                <Link to={getBrandPath(name, sections[0])} className="text-slate-900 hover:text-sky-700 dark:text-slate-100 dark:hover:text-sky-300">{name}</Link>
              </h2>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {sections.map((sectionKey) => (
                  <Link key={sectionKey} to={getBrandPath(name, sectionKey)} className="font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200">
                    {getSectionMeta(sectionKey).label}
                  </Link>
                ))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default BrandsPage;

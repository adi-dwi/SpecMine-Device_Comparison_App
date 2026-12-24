import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import PageIntro from "../../components/Global-components/PageIntro";
import { SPEC_TERMS } from "../../content/specTerms";
import { usePageTitle } from "../../hooks/usePageTitle";

const SpecsPage = () => {
  usePageTitle("Specs explained");
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="space-y-8">
      <PageIntro title="Specs explained">
        Every spec you'll see on a device page, in plain words, with what to look for and what to be careful about.
      </PageIntro>

      <nav aria-label="Specs on this page" className="flex flex-wrap gap-2">
        {SPEC_TERMS.map((term) => (
          <a
            key={term.id}
            href={`#${term.id}`}
            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
          >
            {term.title}
          </a>
        ))}
      </nav>

      <div className="grid gap-5 lg:grid-cols-2">
        {SPEC_TERMS.map((term) => (
          <article
            key={term.id}
            id={term.id}
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 target:border-sky-400 dark:border-slate-700 dark:bg-slate-800/60 dark:target:border-sky-400"
          >
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{term.title}</h2>
            <p className="mt-2 leading-7 text-slate-700 dark:text-slate-200">{term.short}</p>
            <dl className="mt-4 space-y-3 text-sm leading-6">
              <div>
                <dt className="font-bold text-sky-700 dark:text-sky-300">Look for</dt>
                <dd className="text-slate-600 dark:text-slate-300">{term.look}</dd>
              </div>
              <div>
                <dt className="font-bold text-amber-700 dark:text-amber-300">Be careful</dt>
                <dd className="text-slate-600 dark:text-slate-300">{term.care}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
};

export default SpecsPage;

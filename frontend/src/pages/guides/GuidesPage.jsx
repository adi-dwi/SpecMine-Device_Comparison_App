import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiBookOpen } from "react-icons/fi";
import PageIntro from "../../components/Global-components/PageIntro";
import { GUIDES } from "../../content/guides";
import { SPEC_TERMS } from "../../content/specTerms";
import { usePageTitle } from "../../hooks/usePageTitle";

const GuidesPage = () => {
  usePageTitle("Buying guides");

  return (
    <div className="space-y-10">
      <PageIntro title="Buying guides">
        Short guides for each kind of device: what to decide first, what's worth paying for, and what to ignore.
      </PageIntro>

      <section aria-label="Guides by device" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {GUIDES.map((guide) => (
          <Link
            key={guide.slug}
            to={`/guides/${guide.slug}`}
            className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-sky-400/70 dark:border-slate-700/70 dark:bg-slate-800/70"
          >
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{guide.title}</h2>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{guide.summary}</p>
            <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-sky-700 dark:text-sky-300">
              Read the guide <FiArrowRight className="transition group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white/80 p-6 dark:border-slate-700 dark:bg-slate-800/50 md:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 dark:text-slate-100">
              <FiBookOpen className="text-sky-600 dark:text-sky-300" /> Specs explained
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              What {SPEC_TERMS.length} common specs mean in plain words, and how much they matter.
            </p>
          </div>
          <Link to="/specs" className="inline-flex items-center gap-2 self-start rounded-lg border border-sky-400/40 bg-sky-400/10 px-4 py-2 text-sm font-semibold text-sky-700 transition hover:bg-sky-400/20 dark:text-sky-200">
            Open the list <FiArrowRight />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default GuidesPage;

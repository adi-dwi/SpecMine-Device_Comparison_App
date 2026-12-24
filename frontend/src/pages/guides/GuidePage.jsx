import React from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowRight, FiX } from "react-icons/fi";
import PageIntro from "../../components/Global-components/PageIntro";
import NotFound from "../NotFound";
import { GUIDES, getGuide } from "../../content/guides";
import { SPEC_TERMS } from "../../content/specTerms";
import { buildFinderPath } from "../finder/finderLogic";
import { getSectionMeta } from "../devices/deviceSections";
import { usePageTitle } from "../../hooks/usePageTitle";

const cardClass = "rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800/60";
const linkClass = "font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200";

const GuidePage = () => {
  const { slug } = useParams();
  const guide = getGuide(slug);
  usePageTitle(guide?.title);

  if (!guide) return <NotFound />;

  const section = getSectionMeta(guide.sectionKey);
  const terms = guide.terms.map((id) => SPEC_TERMS.find((term) => term.id === id));

  return (
    <div className="space-y-8">
      <Link to="/guides" className={`text-sm ${linkClass}`}>All guides</Link>
      <PageIntro title={guide.title}>{guide.summary}</PageIntro>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="rounded-[30px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_60px_-45px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900/70 md:p-9">
          <ol className="space-y-9">
            {guide.steps.map((step, index) => (
              <li key={step.title} className="grid gap-3 sm:grid-cols-[48px_minmax(0,1fr)] sm:gap-5">
                <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-lg font-black text-sky-700 dark:bg-slate-700 dark:text-sky-300">
                  {index + 1}
                </span>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{step.title}</h2>
                  {step.text.map((paragraph) => (
                    <p key={paragraph} className="mt-3 max-w-[65ch] leading-7 text-slate-600 dark:text-slate-300">{paragraph}</p>
                  ))}
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-700">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Common mistakes</h2>
            <ul className="mt-4 space-y-3">
              {guide.avoid.map((item) => (
                <li key={item} className="flex items-start gap-3 text-slate-600 dark:text-slate-300">
                  <FiX className="mt-1 shrink-0 text-rose-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <aside className="space-y-5">
          {guide.picks.length > 0 && (
            <section className={cardClass}>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Start a shortlist</h2>
              <ul className="mt-4 space-y-3 text-sm">
                {guide.picks.map(({ label, ...choice }) => (
                  <li key={label}>
                    <Link to={buildFinderPath({ category: guide.sectionKey, ...choice })} className={`inline-flex items-center gap-2 ${linkClass}`}>
                      {label} <FiArrowRight className="shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={cardClass}>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Specs that matter here</h2>
            <ul className="mt-4 space-y-4 text-sm">
              {terms.map((term) => (
                <li key={term.id}>
                  <Link to={`/specs#${term.id}`} className={linkClass}>{term.title}</Link>
                  <p className="mt-1 leading-6 text-slate-600 dark:text-slate-400">{term.short}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Ready to look?</h2>
            <Link to={section.path} className={`mt-3 inline-flex items-center gap-2 text-sm ${linkClass}`}>
              Browse {section.label === "TVs" ? section.label : section.label.toLowerCase()} <FiArrowRight />
            </Link>
          </section>
        </aside>
      </div>

      <nav aria-label="Other guides" className="flex flex-wrap gap-3">
        {GUIDES.filter((item) => item.slug !== guide.slug).map((item) => (
          <Link
            key={item.slug}
            to={`/guides/${item.slug}`}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
          >
            {item.title}
          </Link>
        ))}
      </nav>
    </div>
  );
};

export default GuidePage;

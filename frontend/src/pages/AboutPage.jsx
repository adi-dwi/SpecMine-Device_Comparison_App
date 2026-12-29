import React from "react";
import { Link } from "react-router-dom";
import PageIntro from "../components/Global-components/PageIntro";
import { usePageTitle } from "../hooks/usePageTitle";

const SECTIONS = [
  {
    title: "What we record",
    text: [
      "Each entry holds the maker's main specs: chip, memory, storage, screen size, battery, cameras, weight, system, launch year and a price in rupees. Phones and tablets make up most of the catalog.",
      "When something isn't recorded, we say so. We don't fill gaps with estimates.",
    ],
  },
  {
    title: "About the prices",
    text: [
      "Prices are the figures saved in our catalog, not live shop prices. Use them to compare models with each other, then check the current price and stock with a seller.",
    ],
  },
  {
    title: "How the finder ranks devices",
    text: [
      "For each need you pick, we place every matching model against the others and average the results. A model with no recorded value for a need gets no credit for it.",
      "Speed is offered only for phones launched in 2023 or later, listed at up to Rs 30,000, whose chip we checked. We used the maker's page, except for the POCO M6 Pro, where we used its Flipkart listing. We sort those chips into four classes by the design of their fast cores. It isn't a benchmark score, so phones in one class can still differ.",
      "Camera quality isn't offered as a need. Judging it takes sample photos, which we don't have.",
    ],
  },
  {
    title: "How price comparisons work",
    text: [
      "On a device page we compare a model with others in its category priced within 20% of it. Each model counts once. If there are fewer than eight, we leave the section out.",
    ],
  },
  {
    title: "What we don't cover",
    text: [
      "We don't test devices or publish reviews and star ratings. Camera quality, speaker sound and real battery life need hands-on testing, so read or watch a tested review before you decide.",
      "Specs can contain mistakes and can differ by country. Confirm anything important on the maker's page.",
    ],
  },
];

const AboutPage = () => {
  usePageTitle("About our data");

  return (
    <div className="space-y-8">
      <PageIntro title="About our data">
        SpecMine helps you compare devices on their recorded specs. Here is what that can and can't tell you.
      </PageIntro>
      <div className="grid gap-5 lg:grid-cols-2">
        {SECTIONS.map((section) => (
          <section key={section.title} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800/60">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{section.title}</h2>
            {section.text.map((paragraph) => (
              <p key={paragraph} className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
      <p className="text-slate-600 dark:text-slate-300">
        New to specs? <Link to="/specs" className="font-semibold text-sky-700 underline underline-offset-4 dark:text-sky-300">Read what they mean</Link>.
      </p>
    </div>
  );
};

export default AboutPage;

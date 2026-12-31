import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GUIDES } from "./guides.js";
import { SPEC_TERMS, getTermForField } from "./specTerms.js";
import { buildFinderPath, readFinderParams } from "../pages/finder/finderLogic.js";

test("guides only link to terms that exist", () => {
  const ids = new Set(SPEC_TERMS.map((term) => term.id));
  assert.equal(ids.size, SPEC_TERMS.length);
  for (const guide of GUIDES) for (const term of guide.terms) assert.ok(ids.has(term), `${guide.slug}: ${term}`);
});

test("guide shortcuts open the finder with the same choices", () => {
  for (const guide of GUIDES) {
    for (const pick of guide.picks) {
      const read = readFinderParams(new URLSearchParams(buildFinderPath({ category: guide.sectionKey, ...pick }).split("?")[1]));
      assert.equal(read.budget, pick.budget);
      assert.equal(read.from, pick.from ?? null);
      assert.deepEqual(read.needs, pick.needs);
    }
  }
});

test("finds the explanation for a catalog field", () => {
  assert.equal(getTermForField("battery").id, "battery");
  assert.equal(getTermForField("price"), null);
});

test("the sitemap lists every guide", () => {
  const sitemap = readFileSync(new URL("../../public/sitemap.xml", import.meta.url), "utf8");
  for (const guide of GUIDES) assert.ok(sitemap.includes(`/guides/${guide.slug}</loc>`), guide.slug);
});

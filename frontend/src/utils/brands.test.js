import test from "node:test";
import assert from "node:assert/strict";
import { getBrandPath, getBrandSlug, mergeBrands } from "./brands.js";

test("brand links are lower case and keep the category", () => {
  assert.equal(getBrandSlug(" Bang & Olufsen "), "bang-olufsen");
  assert.equal(getBrandPath("Apple"), "/brands/apple");
  assert.equal(getBrandPath("Apple", "phones"), "/brands/apple");
  assert.equal(getBrandPath("Apple", "tablets"), "/brands/apple?category=tablets");
});

test("two spellings of a brand become one entry with both categories", () => {
  assert.deepEqual(
    mergeBrands([["phones", ["POCO", "Apple"]], ["tablets", ["Apple", "iQOO", "Poco", " "]]]),
    [
      { slug: "apple", name: "Apple", sections: ["phones", "tablets"] },
      { slug: "iqoo", name: "iQOO", sections: ["tablets"] },
      { slug: "poco", name: "POCO", sections: ["phones", "tablets"] },
    ]
  );
});

export const getBrandSlug = (brand) =>
  String(brand ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const getBrandPath = (brand, sectionKey) =>
  `/brands/${getBrandSlug(brand)}${sectionKey && sectionKey !== "phones" ? `?category=${sectionKey}` : ""}`;

/**
 * One entry per brand with the categories it appears in. The catalog spells some
 * brands two ways ("POCO" and "Poco"), so names are matched by slug and the first
 * spelling is kept.
 */
export const mergeBrands = (brandsBySection) => {
  const merged = new Map();
  for (const [sectionKey, brands] of brandsBySection) {
    for (const name of brands) {
      const slug = getBrandSlug(name);
      if (!slug) continue;
      if (!merged.has(slug)) merged.set(slug, { slug, name, sections: [] });
      const { sections } = merged.get(slug);
      if (!sections.includes(sectionKey)) sections.push(sectionKey);
    }
  }
  return [...merged.values()].sort((first, second) => first.name.localeCompare(second.name, "en", { sensitivity: "base" }));
};

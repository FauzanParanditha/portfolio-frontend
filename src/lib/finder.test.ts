import { describe, expect, it } from "vitest";

import {
  ANY,
  categoriesOf,
  categoryLabel,
  combos,
  describeCombo,
  filterProjects,
  type FinderProject,
  suggestions,
  surprise,
  tagsOf,
} from "./finder";

const P: FinderProject[] = [
  { slug: "a", title: "A", category: "Web App", tags: ["Go", "Next.js"] },
  { slug: "b", title: "B", category: "API", tags: ["TypeScript"] },
  { slug: "c", title: "C", category: "Website", tags: ["Next.js"] },
  { slug: "d", title: "D", category: "Web App", tags: ["Python"] },
];

describe("finder", () => {
  it("kategori dan teknologi diambil dari data", () => {
    expect(categoriesOf(P)).toEqual(["API", "Web App", "Website"]);
    expect(tagsOf(P)).toEqual(["Go", "Next.js", "Python", "TypeScript"]);
  });

  it("label jamak yang ramah", () => {
    expect(categoryLabel("Web App")).toBe("web apps");
    expect(categoryLabel("API")).toBe("APIs");
    expect(categoryLabel("Website")).toBe("websites");
    expect(categoryLabel(ANY)).toBe("projects");
    expect(describeCombo({ category: "Website", tag: "Go" })).toBe(
      "Go-powered websites",
    );
  });

  it("menyaring menurut kategori dan teknologi (tanpa beda huruf besar)", () => {
    expect(filterProjects(P, ANY, ANY)).toHaveLength(4);
    expect(filterProjects(P, "Web App", ANY).map((p) => p.slug)).toEqual([
      "a",
      "d",
    ]);
    expect(filterProjects(P, ANY, "next.js").map((p) => p.slug)).toEqual([
      "a",
      "c",
    ]);
    expect(filterProjects(P, "Website", "Go")).toHaveLength(0);
  });

  it("Surprise me selalu memberi kombinasi yang punya hasil", () => {
    for (let r = 0; r < 1; r += 0.05) {
      const c = surprise(P, { category: ANY, tag: ANY }, () => r)!;
      expect(filterProjects(P, c.category, c.tag).length).toBeGreaterThan(0);
    }
    expect(combos(P)).toHaveLength(5);
  });

  it("keadaan kosong menyarankan kombinasi terdekat yang ada", () => {
    const s = suggestions(P, { category: "Website", tag: "Go" });
    expect(s.length).toBeGreaterThan(0);
    for (const c of s)
      expect(filterProjects(P, c.category, c.tag).length).toBeGreaterThan(0);
    expect(s[0]).toEqual({ category: ANY, tag: "Go" });
  });
});

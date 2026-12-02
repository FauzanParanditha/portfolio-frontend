import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Isi beranda dicek dari sumbernya (komponen server async dengan banyak data):
 * bento "Built to stay readable." sudah dicabut, diagram alur pindah ke
 * halaman detail proyeknya, dan statistik "76%" tidak ditampilkan lagi.
 */
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("beranda", () => {
  it("tanpa FocusBento dan tanpa diagram alur", () => {
    const home = read("src/app/page.tsx");
    expect(home).not.toMatch(/FocusBento|BackendFlow/);
  });

  it("statistik 'Handler tests' (76%) tidak dirender di bagian mana pun", () => {
    const pakai = [
      "src/app/page.tsx",
      "src/components/site/HomeHero.tsx",
      "src/components/site/ProcessSteps.tsx",
      "src/components/site/WorkCarousel.tsx",
      "src/components/site/StackAccordion.tsx",
    ].map(read);
    for (const src of pakai) expect(src).not.toMatch(/PROFILE\.stats|76%/);
  });
});

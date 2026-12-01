import { describe, expect, it } from "vitest";
import { wideCards } from "./gridSpans";

/** Jumlah sel yang terisi pada grid dua kolom. */
const cells = (wide: boolean[]) => wide.reduce((n, w) => n + (w ? 2 : 1), 0);

describe("wideCards — grid indeks proyek tanpa celah", () => {
  it.each(Array.from({ length: 13 }, (_, i) => i))(
    "%i kartu: setiap baris dua kolom terisi penuh",
    (count) => {
      const wide = wideCards(count);
      expect(wide).toHaveLength(count);
      expect(cells(wide) % 2).toBe(0);
    },
  );

  it("kartu pertama menjadi kartu utama mulai tiga kartu", () => {
    expect(wideCards(2)).toEqual([false, false]);
    expect(wideCards(3)).toEqual([true, false, false]);
    expect(wideCards(6)).toEqual([true, false, false, false, false, true]);
  });

  it("satu kartu saja selebar grid", () => {
    expect(wideCards(1)).toEqual([true]);
  });
});

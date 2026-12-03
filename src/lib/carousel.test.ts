import { describe, expect, it } from "vitest";

import {
  activeIndex,
  bendFromVelocity,
  clickedIndex,
  curve,
  dragVelocity,
  INTRO_MS,
  introOffset,
  nearestWrap,
  releaseTarget,
  scrollForProgress,
  stageScale,
  uncurveX,
  wrapOffset,
} from "./carousel";

describe("carousel — fisika", () => {
  it("indeks aktif dan jarak melingkar", () => {
    expect(activeIndex(0, 6)).toBe(0);
    expect(activeIndex(2.4, 6)).toBe(2);
    expect(activeIndex(-1, 6)).toBe(5);
    expect(activeIndex(7, 6)).toBe(1);
    expect(wrapOffset(0, 0, 6)).toBe(0);
    expect(wrapOffset(5, 0, 6)).toBe(-1); // kartu terakhir di kiri kartu pertama
    expect(wrapOffset(1, 0.5, 6)).toBe(0.5);
  });

  it("inersia: kibasan memproyeksikan target ke depan, dibatasi", () => {
    expect(releaseTarget(2.2, 0)).toBe(2);
    expect(releaseTarget(2.2, 3)).toBe(3); // 2,2 + 0,66
    expect(releaseTarget(2.2, -3)).toBe(2 - 0); // 2,2 − 0,66 = 1,54 → 2
    expect(releaseTarget(2, 100)).toBe(5); // dibatasi 3 kartu
  });

  it("kecepatan seretan dari sampel terbaru; berhenti dulu = nol", () => {
    const s = [
      { pos: 0, t: 0 },
      { pos: 0.5, t: 50 },
      { pos: 1, t: 100 },
    ];
    expect(dragVelocity(s, 100)).toBeCloseTo(10); // 1 kartu / 0,1 dtk
    expect(dragVelocity(s, 400)).toBe(0);
  });

  it("tekukan naik menurut kecepatan, 0…1", () => {
    expect(bendFromVelocity(0)).toBe(0);
    expect(bendFromVelocity(2)).toBeGreaterThan(0.3);
    expect(bendFromVelocity(-50)).toBeLessThanOrEqual(1);
  });

  it("lengkung layar cekung dan kebalikannya", () => {
    const c = curve(0, 720, 0.16, 0.3);
    expect(c).toEqual({ x: 0, ky: 1 });
    const e = curve(720, 720, 0.16, 0.3);
    expect(e.x).toBeCloseTo(720 * 1.16);
    expect(e.ky).toBeCloseTo(1.3);
    expect(uncurveX(curve(500, 720, 0.16, 0).x, 720, 0.16)).toBeCloseTo(500);
  });

  it("skala panggung: yang lebih kecil antara lebar dan tinggi", () => {
    expect(stageScale(1440, 2000)).toBe(1); // dibatasi lebar
    expect(stageScale(1920, 2000)).toBeCloseTo(1.333, 2);
    // Layar pendek: tinggi yang menentukan (350 × 1,36 = 476 px per skala 1).
    expect(stageScale(1920, 476 * 0.8)).toBeCloseTo(0.8);
    expect(scrollForProgress(2, 450)).toBe(900);
    expect(scrollForProgress(-1, 450)).toBe(0);
  });
});

describe("pita untuk n kecil", () => {
  it("n < 5: jarak lurus tanpa bungkus — tidak ada kartu yang melompat sisi", () => {
    // n=2: kartu kedua tetap di kanan saat pita bergeser sedikit.
    expect(wrapOffset(1, 0, 2)).toBe(1);
    expect(wrapOffset(1, 0.01, 2)).toBeCloseTo(0.99);
    expect(wrapOffset(0, 0.01, 2)).toBeCloseTo(-0.01);
    // n=3 di pos 0,5: tidak ada lompatan (dulu kartu 2 lompat ke −1,5).
    expect(wrapOffset(2, 0.49, 3)).toBeCloseTo(1.51);
    expect(wrapOffset(2, 0.51, 3)).toBeCloseTo(1.49);
    expect(wrapOffset(0, 0, 1)).toBe(0);
  });

  it("klik kartu: pita lurus hanya ke kartu yang ada; pita melingkar dibungkus", () => {
    expect(clickedIndex(0, -1, 3)).toBeNull();
    expect(clickedIndex(0, 1, 3)).toBe(1);
    expect(clickedIndex(2, 1, 3)).toBeNull();
    expect(clickedIndex(0, -1, 6)).toBe(5);
    expect(clickedIndex(5, 1, 6)).toBe(0);
  });

  it("tanpa intro dan tanpa bungkus posisi untuk pita lurus", () => {
    expect(introOffset(0, 3)).toBe(0);
    expect(nearestWrap(2.4, 0, 3)).toBe(2.4);
  });
});

describe("introOffset", () => {
  it("mulai satu putaran penuh, meluruh monoton ke 0, berhenti tepat di akhir", () => {
    expect(introOffset(0, 6)).toBe(6);
    let prev = Infinity;
    for (let t = 0; t <= INTRO_MS; t += 50) {
      const v = introOffset(t, 6);
      expect(v).toBeLessThanOrEqual(prev);
      expect(v).toBeGreaterThanOrEqual(0);
      prev = v;
    }
    expect(introOffset(INTRO_MS, 6)).toBe(0);
    expect(introOffset(INTRO_MS + 500, 6)).toBe(0);
  });

  it("cepat di awal, pelan di akhir (ease-out)", () => {
    const awal = introOffset(0, 6) - introOffset(INTRO_MS * 0.1, 6);
    const akhir =
      introOffset(INTRO_MS * 0.8, 6) - introOffset(INTRO_MS * 0.9, 6);
    expect(awal).toBeGreaterThan(akhir * 20);
  });

  it("tanpa intro untuk satu proyek", () => {
    expect(introOffset(0, 1)).toBe(0);
  });
});

describe("nearestWrap", () => {
  it("membawa posisi ke salinan terdekat dari target di pita melingkar", () => {
    expect(nearestWrap(5.6, 0, 6)).toBeCloseTo(-0.4);
    expect(nearestWrap(2.2, 0, 6)).toBeCloseTo(2.2);
    expect(nearestWrap(-4.5, 1, 6)).toBeCloseTo(1.5);
  });
});

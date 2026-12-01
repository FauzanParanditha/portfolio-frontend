import { describe, expect, it } from "vitest";

import {
  activeIndex,
  bendFromVelocity,
  curve,
  dragVelocity,
  releaseTarget,
  scrollForProgress,
  stageScale,
  settled,
  springStep,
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

  it("pegas teredam kritis tiba di target tanpa melewatinya jauh", () => {
    let s = { pos: 0, vel: 0 };
    let max = 0;
    for (let i = 0; i < 120; i++) {
      s = springStep(s.pos, s.vel, 1, 1 / 60);
      max = Math.max(max, s.pos);
    }
    expect(settled(s.pos, s.vel, 1)).toBe(true);
    expect(max).toBeLessThan(1.001);
    // Stabil untuk langkah besar.
    const big = springStep(0, 0, 1, 0.5);
    expect(Number.isFinite(big.pos)).toBe(true);
    expect(big.pos).toBeLessThanOrEqual(1);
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

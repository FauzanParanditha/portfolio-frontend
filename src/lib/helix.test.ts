import { describe, expect, it } from "vitest";

import { cardPose, listOpacity, RADIUS, VISIBLE_RANGE } from "./helix";
import { lerpFactor, plateau } from "./scrollMotion";

describe("helix", () => {
  it("jeda: kemajuan visual diam di sekitar tiap proyek, lalu berpindah", () => {
    expect(plateau(2)).toBe(2);
    expect(plateau(2.1)).toBe(2);
    expect(plateau(2.9)).toBe(3);
    expect(plateau(2.5)).toBeCloseTo(2.5);
    // Monoton naik.
    let prev = -1;
    for (let r = 0; r <= 3; r += 0.01) {
      const v = plateau(r);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
  });

  it("kartu depan tanpa rotasi/kabut; kartu berikutnya ke kanan bawah, yang lewat ke kiri atas", () => {
    const front = cardPose(0, 1);
    expect(front.transform).toContain("translate3d(0.0px, 0.0px, 0.0px)");
    expect(front.haze).toBe(0);
    const next = cardPose(1, 1);
    const prev = cardPose(-1, 1);
    const xy = (t: string) =>
      t
        .match(/translate3d\((-?[\d.]+)px, (-?[\d.]+)px/)!
        .slice(1)
        .map(Number);
    const [nx, ny] = xy(next.transform);
    const [px, py] = xy(prev.transform);
    expect(nx).toBeCloseTo(RADIUS * 0.5, 0); // sin 30°
    expect(ny).toBeGreaterThan(0);
    expect(px).toBeLessThan(0);
    expect(py).toBeLessThan(0);
    // Kedalaman lewat kabut (opacity), bukan filter blur.
    expect(next.haze).toBeGreaterThan(0.1);
    expect(cardPose(2, 1).haze).toBeGreaterThan(next.haze);
    expect(cardPose(3.4, 1).haze).toBeLessThanOrEqual(0.62);
    expect(Object.keys(front)).not.toContain("blur");
  });

  it("diskalakan dengan lebar panggung; jauh dari depan tidak digambar", () => {
    const a = cardPose(1, 1).transform;
    const b = cardPose(1, 4 / 3).transform; // 1920 / 1440
    expect(a).not.toBe(b);
    expect(cardPose(VISIBLE_RANGE + 0.1, 1).visible).toBe(false);
    expect(cardPose(-VISIBLE_RANGE - 0.1, 1).visible).toBe(false);
  });

  it("opasitas daftar menurut jarak: 1 / .5 / .35 / .25", () => {
    expect(listOpacity(0)).toBe(1);
    expect(listOpacity(1)).toBe(0.5);
    expect(listOpacity(-2)).toBeCloseTo(0.35);
    expect(listOpacity(3)).toBeCloseTo(0.25);
  });

  it("lerp tidak bergantung laju bingkai", () => {
    expect(lerpFactor(0.12, 1000 / 60)).toBeCloseTo(0.12);
    const dua = 1 - (1 - 0.12) ** 2;
    expect(lerpFactor(0.12, 2000 / 60)).toBeCloseTo(dua);
  });
});

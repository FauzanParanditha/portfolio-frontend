import { describe, expect, it } from "vitest";

import {
  activeStep,
  containerSvh,
  frameAt,
  INTRO,
  slideCovered,
  slideOffset,
} from "./processMotion";

describe("processMotion", () => {
  it("tinggi kontainer: satu layar + pembuka + langkah + ekor", () => {
    expect(containerSvh(4)).toBe(550);
  });

  it("pembuka: judul ditahan, lalu mengecil; SCROLL memudar; baris muncul di akhir", () => {
    expect(frameAt(0, 4)).toMatchObject({
      shrink: 0,
      cue: 1,
      intro: 1,
      chrome: 0,
      step: 0,
    });
    const mid = frameAt(0.6, 4);
    expect(mid.shrink).toBeGreaterThan(0);
    expect(mid.shrink).toBeLessThan(1);
    expect(mid.cue).toBe(0);
    const end = frameAt(INTRO, 4);
    expect(end).toMatchObject({ shrink: 1, intro: 0, chrome: 1, step: 0 });
  });

  it("langkah dengan jeda, dibatasi 0…n−1", () => {
    expect(frameAt(INTRO + 1, 4).step).toBe(1);
    expect(frameAt(INTRO + 1.1, 4).step).toBe(1); // jeda
    expect(frameAt(INTRO + 1.5, 4).step).toBeCloseTo(1.5);
    expect(frameAt(INTRO + 9, 4).step).toBe(3);
    expect(activeStep(1.6, 4)).toBe(2);
    expect(activeStep(7, 4)).toBe(3);
  });

  it("slide masuk dari kanan dan tertutup oleh yang berikutnya", () => {
    expect(slideOffset(0, 0)).toBe(0);
    expect(slideOffset(2, 1)).toBe(1); // masih di kanan
    expect(slideOffset(2, 1.5)).toBeCloseTo(0.5);
    expect(slideOffset(2, 2)).toBe(0);
    expect(slideCovered(1, 1.25)).toBeCloseTo(0.25);
    expect(slideCovered(1, 0.5)).toBe(0);
  });
});

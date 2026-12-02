import { describe, expect, it } from "vitest";

import {
  activeStep,
  containerSvh,
  frameAt,
  INTRO,
  cardPose,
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

  it("kartu: berikutnya masuk dari kanan, sekarang keluar ke kiri sambil mengecil dan memudar", () => {
    expect(cardPose(1, 1)).toMatchObject({
      x: 0,
      scale: 1,
      opacity: 1,
      visible: true,
    });
    const masuk = cardPose(2, 1.5);
    expect(masuk.x).toBeCloseTo(80);
    expect(masuk.inner).toBeLessThan(0); // isi bergeser berlawanan
    expect(masuk.z).toBeGreaterThan(cardPose(1, 1.5).z); // menutupi
    const keluar = cardPose(1, 1.5);
    expect(keluar.x).toBeLessThan(0);
    expect(keluar.scale).toBeLessThan(1);
    expect(keluar.opacity).toBeLessThan(1);
    expect(cardPose(3, 1).visible).toBe(false);
    expect(cardPose(0, 1).visible).toBe(false);
  });

  it("pembuka: kartu belum tampil, lalu naik ke tempatnya", () => {
    expect(frameAt(0, 4).card).toBe(0);
    expect(frameAt(INTRO, 4).card).toBe(1);
  });
});

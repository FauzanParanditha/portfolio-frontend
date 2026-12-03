/**
 * Pemetaan gulir → gerak untuk panel menempel "How I build" (ProcessStage).
 * Fungsi murni, supaya bisa diuji tanpa peramban.
 *
 * Satuan gulir `u` = jarak yang sudah digulir DI DALAM kontainer, dalam
 * tinggi layar (1 = satu layar). Kontainer setinggi
 * `100svh + (INTRO + (n − 1) + TAIL) × 100svh`:
 *
 *   u 0      … INTRO        pembuka: judul raksasa ditahan, lalu mengecil
 *                            menjadi header; penanda SCROLL memudar; teks
 *                            pembuka berganti dengan baris langkah,
 *                            penghitung, dan meta.
 *   u INTRO  … INTRO + n−1  pindah langkah, satu layar per langkah, dengan
 *                            jeda (plateau) di sekitar tiap langkah.
 *   u … + TAIL              langkah terakhir ditahan sebentar, lalu halaman
 *                            lanjut.
 */
import { plateau } from "@/lib/scrollMotion";

export const INTRO = 1;
export const TAIL = 0.5;
/** Bagian tiap segmen langkah yang diam (jeda). */
export const STEP_STILL = 0.3;

/** Tinggi kontainer (svh) untuk `n` langkah. */
export function containerSvh(n: number): number {
  return 100 + (INTRO + Math.max(0, n - 1) + TAIL) * 100;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 di `a`, 1 di `b`, halus di antaranya (smoothstep). */
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export interface ProcessFrame {
  /** 0 = judul raksasa, 1 = header kecil. */
  shrink: number;
  /** Kartu bukti naik ke tempatnya (0 = belum tampil, 1 = di tempat). */
  card: number;
  /** Penanda "SCROLL" di samping judul raksasa. */
  cue: number;
  /** Teks pembuka (paragraf, meta, tautan) di fase pembuka. */
  intro: number;
  /** Baris langkah, penghitung, dan meta header (muncul dari blur). */
  chrome: number;
  /** Posisi langkah (0 … n−1), sudah dengan jeda. */
  step: number;
}

/** Semua nilai gerak untuk posisi gulir `u` (layar) dan `n` langkah. */
export function frameAt(u: number, n: number): ProcessFrame {
  const i = clamp01(u / INTRO);
  const raw = Math.min(n - 1, Math.max(0, u - INTRO));
  return {
    shrink: smooth(0.32, 0.92, i),
    card: smooth(0.62, 1, i),
    cue: 1 - smooth(0.2, 0.45, i),
    intro: 1 - smooth(0.42, 0.66, i),
    chrome: smooth(0.78, 1, i),
    step: plateau(raw, STEP_STILL),
  };
}

/** Langkah aktif (dibulatkan) untuk posisi langkah `step`. */
export function activeStep(step: number, n: number): number {
  return Math.min(n - 1, Math.max(0, Math.round(step)));
}

export interface CardPose {
  /** Geser horizontal, dalam persen lebar kartu. */
  x: number;
  scale: number;
  opacity: number;
  /** Geser isi kartu (px), berlawanan dengan arah kartu: parallax. */
  inner: number;
  /** Kartu di atas tumpukan (yang sedang masuk). */
  z: number;
  visible: boolean;
}

/** Jarak geser isi kartu (px) saat kartu masuk. */
export const INNER_SHIFT = 56;

/**
 * Pose kartu bukti `i` untuk posisi langkah `step`. Hanya kartu yang bergerak
 * (latar panel diam):
 *   - kartu berikutnya (0 < d ≤ 1) masuk dari kanan, menutupi kartu sekarang;
 *   - kartu sekarang (−1 ≤ d < 0) keluar ke kiri sambil sedikit mengecil dan
 *     memudar;
 *   - isi kartu bergeser berlawanan arah (parallax di dalam bingkai).
 */
export function cardPose(i: number, step: number): CardPose {
  const d = i - step;
  if (d >= 1 || d <= -1) {
    return {
      x: d > 0 ? 160 : -40,
      scale: 1,
      opacity: 0,
      inner: 0,
      z: 0,
      visible: false,
    };
  }
  if (d >= 0) {
    return {
      x: d * 160,
      scale: 1,
      opacity: 1,
      inner: -d * INNER_SHIFT,
      z: 2,
      visible: true,
    };
  }
  const e = -d;
  return {
    x: -e * 40,
    scale: 1 - e * 0.12,
    opacity: Math.max(0, 1 - e * 1.4),
    inner: e * (INNER_SHIFT / 2),
    z: 1,
    visible: e < 0.72,
  };
}

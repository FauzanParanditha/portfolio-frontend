/**
 * Primitif gerak bersama untuk ketiga panel yang digerakkan gulir (heliks
 * /projects, carousel Selected work, How I build). Fungsi murni.
 */

/** Bagian tiap segmen yang DIAM di sekitar bilangan bulat (jeda di depan). */
export const PLATEAU = 0.24;

/**
 * Petakan kemajuan gulir mentah (0…n−1) ke kemajuan visual dengan jeda:
 * di sekitar tiap bilangan bulat kemajuan visual tertahan (kartu diam di
 * depan), di antaranya berpindah dengan easing.
 */
export function plateau(raw: number, still = PLATEAU): number {
  const i = Math.floor(raw);
  const t = raw - i;
  const edge = still / 2;
  if (t <= edge) return i;
  if (t >= 1 - edge) return i + 1;
  const u = (t - edge) / (1 - still);
  // easeInOutCubic
  const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  return i + e;
}

/**
 * Langkah lerp yang tidak bergantung laju bingkai: faktor `k` per bingkai
 * 60 fps, disesuaikan dengan `dtMs` sesungguhnya.
 */
export function lerpFactor(k: number, dtMs: number): number {
  return 1 - Math.pow(1 - k, Math.max(0, dtMs) / (1000 / 60));
}

/** Media yang memakai panel gerak (sama dengan kelas CSS `lg:motion-safe`). */
export const MOTION_QUERY =
  "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

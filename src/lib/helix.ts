/**
 * Matematika heliks untuk indeks /projects (ProjectIndexSticky). Fungsi murni,
 * tanpa DOM, supaya bisa diuji.
 *
 * Sampul proyek duduk di permukaan silinder tegak yang dilihat dengan
 * perspektif: tiap proyek berjarak STEP_DEG di sekeliling sumbu dan turun
 * DROP px per langkah — spiral. Proyek yang lewat naik ke kiri atas sambil
 * miring dan mengabur; proyek berikutnya datang dari kanan bawah.
 *
 * Angka dasarnya diukur pada panggung selebar 1440 px lalu diskalakan dengan
 * lebar panggung, dibatasi 1440 (`scale` = min(lebar, 1440) / 1440) supaya di
 * layar lebih lebar heliks tetap sejajar dengan kontainer teks:
 *
 *   jari-jari R 1093 px, perspektif 1836 px, kartu 580 × 363 px,
 *   turun 205 px per 30°.
 *
 * Dengan angka itu kartu di 30° tampak ±380 px lebar dan bergeser ±500 px ke
 * kanan, di 90° nyaris tegak lurus layar, dan di 180° (belakang) ±250 px.
 */

export const BASE_WIDTH = 1440;
/** Pusat heliks bergeser 3% panggung dasar (≈43 px) ke kanan dari tengah. */
export const ANCHOR_SHIFT = BASE_WIDTH * 0.03;
export const RADIUS = 1093;
export const PERSPECTIVE = 1836;
export const CARD_W = 580;
export const CARD_H = 363;
export const DROP = 205;
export const STEP_DEG = 30;
/** Kartu dengan |d| di atas ini disembunyikan (tidak digambar, tidak diblur). */
export const VISIBLE_RANGE = 3.5;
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

export interface CardPose {
  /** Nilai CSS `transform`. */
  transform: string;
  /** Blur dalam px (0 = tanpa filter). */
  blur: number;
  /** Opasitas lapisan gelap di atas sampul. */
  shade: number;
  opacity: number;
  visible: boolean;
  /** Sudut dalam derajat (untuk sisi belakang). */
  deg: number;
}

/** Pose satu kartu pada jarak `d` (= indeks − kemajuan) dari depan. */
export function cardPose(d: number, scale: number): CardPose {
  const ad = Math.abs(d);
  const deg = d * STEP_DEG;
  const rad = (deg * Math.PI) / 180;
  const r = RADIUS * scale;
  const x = r * Math.sin(rad);
  const z = r * (Math.cos(rad) - 1);
  const y = d * DROP * scale;
  return {
    transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${deg.toFixed(2)}deg)`,
    blur: Math.min(14, Math.max(0, 4.75 * ad - 0.5)),
    shade: Math.min(0.55, 0.05 * ad * ad),
    // Kartu yang sudah lewat (d < 0) sedikit memudar: ia naik ke kiri atas,
    // tempat judul bagian, dan judulnya harus tetap terbaca.
    opacity:
      Math.min(1, Math.max(0, (VISIBLE_RANGE - ad) / 0.7)) *
      (d < 0 ? Math.max(0.35, 1 - 0.4 * ad) : 1),
    visible: ad <= VISIBLE_RANGE,
    deg,
  };
}

/** Opasitas nama di daftar menurut jarak dari yang aktif: 1 / .5 / .35 / .25 … */
export function listOpacity(dist: number): number {
  const d = Math.abs(dist);
  if (d <= 1) return 1 - 0.5 * d;
  if (d <= 2) return 0.5 - 0.15 * (d - 1);
  if (d <= 3) return 0.35 - 0.1 * (d - 2);
  return Math.max(0.16, 0.25 - 0.04 * (d - 3));
}

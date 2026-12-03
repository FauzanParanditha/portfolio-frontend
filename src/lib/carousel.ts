/**
 * Fisika dan tata letak carousel "Selected work" di beranda. Fungsi murni,
 * tanpa DOM atau WebGL, supaya bisa diuji.
 *
 * Posisi carousel `pos` adalah bilangan riil dalam satuan KARTU: 0 = kartu
 * pertama di tengah, 2,5 = di antara kartu ketiga dan keempat. Pitanya
 * melingkar, jadi `pos` tidak dibatasi; indeks proyek = pos mod n.
 */

/** Ukuran dasar pada lebar 1440 px (diskalakan dengan lebar panggung). */
export const BASE_WIDTH = 1440;
export const CARD_W = 555;
export const CARD_H = 350;
export const GAP = 40;

/** Skala tata letak untuk lebar panggung `w`, dibatasi agar tetap wajar. */
export function layoutScale(w: number): number {
  return Math.min(1.35, Math.max(0.7, w / BASE_WIDTH));
}

/**
 * Tinggi panggung relatif terhadap tinggi kartu: ruang untuk "mangkuk" (tepi
 * atas-bawah pita yang mengembang ke samping).
 */
export const STAGE_RATIO = 1.36;

/**
 * Skala kartu untuk panggung `w` × `h`: yang lebih kecil antara skala lebar
 * dan skala tinggi, supaya pita selalu muat di panggungnya — juga di layar
 * lebar tapi pendek (1440×900).
 */
export function stageScale(w: number, h: number): number {
  const byHeight = h > 0 ? h / (CARD_H * STAGE_RATIO) : Infinity;
  return Math.max(0.45, Math.min(layoutScale(w), byHeight));
}

/**
 * Posisi gulir (px dari puncak kontainer) untuk kemajuan `p`, dengan
 * `step` px per proyek. Kebalikan dari kemajuan mentah = gulir / step.
 */
export function scrollForProgress(p: number, step: number): number {
  return Math.max(0, p) * step;
}

/** Jarak tengah-ke-tengah dua kartu bersebelahan (px) pada skala `s`. */
export function pitch(s: number): number {
  return (CARD_W + GAP) * s;
}

/** Modulo yang selalu positif. */
export function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

/** Indeks proyek yang paling dekat ke tengah. */
export function activeIndex(pos: number, n: number): number {
  return n > 0 ? mod(Math.round(pos), n) : 0;
}

/**
 * Pita baru melingkar bila ada cukup kartu untuk mengisi kedua sisi panggung.
 * Dengan lebih sedikit kartu, membungkus membuat kartu melompat dari satu
 * sisi ke sisi lain (n=2: kartu kedua pindah dari −1 ke +0,99 begitu pita
 * bergeser sedikit).
 */
export const MIN_WRAP = 5;

/** Pita melingkar untuk `n` kartu? */
export function wraps(n: number): boolean {
  return n >= MIN_WRAP;
}

/**
 * Jarak (dalam kartu, bertanda) kartu `i` dari tengah pada posisi `pos`.
 * Pita melingkar (n ≥ MIN_WRAP): dibungkus ke [−n/2, n/2), kartu terakhir
 * duduk di kiri kartu pertama. Selain itu: jarak lurus `i − pos`, tanpa
 * bungkus — kartu di luar rentang cukup disembunyikan pemanggil.
 */
export function wrapOffset(i: number, pos: number, n: number): number {
  if (!wraps(n)) return i - pos;
  return mod(i - pos + n / 2, n) - n / 2;
}

/**
 * Proyek mana yang diklik bila kartu pada jarak `d` (dibulatkan) dari kartu
 * terdekat ke `pos` ditekan. Pita melingkar: indeks dibungkus (kartu di kiri
 * proyek pertama adalah proyek terakhir). Pita lurus: `null` bila di sana
 * tidak ada kartu.
 */
export function clickedIndex(pos: number, d: number, n: number): number | null {
  const raw = Math.round(pos) + d;
  if (wraps(n)) return mod(raw, n);
  return raw >= 0 && raw < n ? raw : null;
}

/**
 * Target menempel setelah seretan dilepas: posisi diproyeksikan ke depan
 * menurut kecepatan (inersia, `velocity` dalam kartu/detik), lalu dibulatkan
 * ke kartu terdekat. Lompatan dibatasi `maxSkip` kartu supaya kibasan keras
 * tidak melempar terlalu jauh.
 */
export function releaseTarget(
  pos: number,
  velocity: number,
  inertia = 0.22,
  maxSkip = 3,
): number {
  const projected = pos + velocity * inertia;
  const target = Math.round(projected);
  const from = Math.round(pos);
  return Math.min(from + maxSkip, Math.max(from - maxSkip, target));
}

/**
 * Pelacak kecepatan seretan: rata-rata berbobot dari sampel terakhir
 * (posisi dalam kartu, waktu dalam ms). Sampel lebih tua dari `windowMs`
 * diabaikan, jadi berhenti sebelum melepas = kecepatan nol.
 */
export function dragVelocity(
  samples: { pos: number; t: number }[],
  now: number,
  windowMs = 90,
): number {
  const recent = samples.filter((s) => now - s.t <= windowMs);
  if (recent.length < 2) return 0;
  const a = recent[0];
  const b = recent[recent.length - 1];
  const dt = (b.t - a.t) / 1000;
  return dt > 0 ? (b.pos - a.pos) / dt : 0;
}

/**
 * Kekuatan tekukan dari kecepatan (kartu/detik), 0…1, menghalus: seretan
 * pelan hampir tidak menambah tekukan, kibasan cepat mendekati 1.
 */
export function bendFromVelocity(velocity: number): number {
  const v = Math.abs(velocity);
  return 1 - Math.exp(-v / 2.5);
}

/**
 * Lengkungan "layar cekung" di ruang layar, untuk koordinat x (px, dari
 * tengah panggung) dan setengah lebar panggung `half`. Dipakai shader (rumus
 * yang sama ditulis di GLSL) dan untuk menebak kartu yang diklik.
 *
 *   nx = x / half
 *   x' = x · (1 + stretch · nx²)        kartu samping memanjang ke tepi
 *   ky = 1 + bowl · nx²                 tepi atas naik, tepi bawah turun
 */
export function curve(
  x: number,
  half: number,
  stretch: number,
  bowl: number,
): { x: number; ky: number } {
  const nx = x / half;
  return { x: x * (1 + stretch * nx * nx), ky: 1 + bowl * nx * nx };
}

/** Kebalikan `curve` untuk x (Newton beberapa langkah): layar → pita. */
export function uncurveX(xs: number, half: number, stretch: number): number {
  let x = xs;
  for (let k = 0; k < 6; k++) {
    const nx = x / half;
    const f = x * (1 + stretch * nx * nx) - xs;
    const df = 1 + 3 * stretch * nx * nx;
    x -= f / df;
  }
  return x;
}

/** Parameter lengkung dasar dan tambahan menurut kecepatan. */
export const STRETCH = 0.16;
export const STRETCH_VEL = 0.14;
export const BOWL = 0.3;
export const BOWL_VEL = 0.34;

/**
 * Intro saat bagian Work pertama kali masuk layar: pita berputar cepat ke
 * kanan satu putaran penuh lalu melambat dan berhenti di proyek pertama.
 *
 * Mengembalikan offset (dalam kartu) yang DITAMBAHKAN ke posisi visual:
 * mulai `loops × n` (pita melingkar, jadi tampak sama dengan 0) dan meluruh
 * ke 0 dengan ease-out quint — cepat di awal, mendarat pelan. Posisi yang
 * menurun berarti kartu bergerak ke KANAN.
 */
export const INTRO_MS = 1700;
export function introOffset(
  elapsedMs: number,
  n: number,
  durationMs = INTRO_MS,
  loops = 1,
): number {
  // Hanya pita melingkar: putaran penuh pada pita lurus akan menampilkan
  // ruang kosong.
  if (!wraps(n) || elapsedMs >= durationMs) return 0;
  const t = Math.max(0, elapsedMs) / durationMs;
  const eased = 1 - Math.pow(1 - t, 5);
  return loops * n * (1 - eased);
}

/**
 * Posisi `pos` dibawa ke salinan terdekat dari `target` di pita melingkar
 * (selisih di rentang [−n/2, n/2)). Dipakai saat intro dibatalkan: posisi
 * yang sedang tampak diteruskan tanpa lompatan dan tanpa memutar ulang.
 */
export function nearestWrap(pos: number, target: number, n: number): number {
  if (!wraps(n)) return pos;
  return target + (mod(pos - target + n / 2, n) - n / 2);
}

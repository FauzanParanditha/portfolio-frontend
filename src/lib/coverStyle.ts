/**
 * Gaya sampul proyek — SATU sumber untuk sampul DOM (ProjectCover, server)
 * dan tekstur Canvas2D carousel WebGL (coverTexture, klien). Berkas ini
 * sengaja tanpa React dan tanpa next/image, supaya chunk WebGL tidak ikut
 * menarik komponen server.
 *
 * Isi: tata letak dan nada (dipilih dari hash slug), monogram, dan warna
 * tiap nada dalam dua bentuk — kelas Tailwind (DOM) dan warna literal
 * (Canvas2D).
 */

export type Layout = "corner" | "bleed" | "rings" | "stack";
export type ToneName = "ink" | "ember" | "sand" | "rust";

/** Nada sampul untuk DOM (ProjectCover): kelas Tailwind + gradien CSS. */
export interface Tone {
  /** Warna latar + warna teks dasar. */
  surface: string;
  /** Gradien latar; `seed` menggeser letak cahaya per proyek. */
  background: (seed: number) => string;
  /** Warna monogram. */
  mark: string;
  /** Teks pendukung (kategori, teknologi). */
  sub: string;
  /** Titik aksen kecil. */
  dot: string;
  /** Warna garis halus (kisi, cincin) — dipakai di gradien CSS. */
  line: string;
  /** Lingkaran pusat tata letak "rings". */
  disc: string;
}

const LAYOUTS: Layout[] = ["corner", "bleed", "rings", "stack"];
const TONE_NAMES: ToneName[] = ["ink", "ember", "sand", "rust"];

// Empat letak cahaya untuk nada tinta; dipilih dari slug.
const INK_GLOWS = [
  "radial-gradient(70% 70% at 90% 100%, rgba(255,90,31,.55), transparent 70%), radial-gradient(50% 60% at 0% 0%, rgba(122,40,8,.7), transparent 70%)",
  "radial-gradient(70% 80% at 10% 100%, rgba(255,90,31,.5), transparent 70%), radial-gradient(60% 50% at 100% 0%, rgba(255,201,163,.18), transparent 70%)",
  "radial-gradient(80% 60% at 50% 120%, rgba(255,125,58,.55), transparent 70%), radial-gradient(40% 60% at 100% 30%, rgba(122,40,8,.8), transparent 70%)",
  "radial-gradient(60% 70% at 100% 0%, rgba(255,90,31,.45), transparent 70%), radial-gradient(70% 70% at 0% 100%, rgba(122,40,8,.75), transparent 70%)",
];

export const TONES: Record<ToneName, Tone> = {
  ink: {
    surface: "bg-ink text-cream",
    background: (seed) => INK_GLOWS[seed % INK_GLOWS.length],
    mark: "from-peach via-ember-hot to-ember bg-gradient-to-br bg-clip-text text-transparent",
    sub: "text-cream/70",
    dot: "bg-ember",
    line: "247,242,234",
    disc: "bg-ember text-ink",
  },
  ember: {
    surface: "bg-ember text-ink",
    background: (seed) =>
      `radial-gradient(75% 65% at ${seed % 2 ? "15% 10%" : "85% 15%"}, #ffc9a3, transparent 62%), radial-gradient(80% 80% at ${seed % 2 ? "90% 100%" : "10% 100%"}, #7a2808, transparent 70%), linear-gradient(160deg, #ff7d3a, #ff5a1f 50%, #c2400d)`,
    mark: "text-ink",
    sub: "text-ink/75",
    dot: "bg-ink",
    line: "22,12,7",
    disc: "bg-ink text-ember-hot",
  },
  sand: {
    surface: "bg-sand text-ink",
    background: (seed) =>
      `radial-gradient(60% 70% at ${seed % 2 ? "100% 100%" : "0% 100%"}, rgba(255,90,31,.28), transparent 70%), linear-gradient(180deg, #fffcf8, #efe6da)`,
    mark: "text-clay",
    sub: "text-stone",
    dot: "bg-ember",
    line: "22,12,7",
    disc: "bg-ink text-cream",
  },
  rust: {
    surface: "bg-rust text-cream",
    background: (seed) =>
      `radial-gradient(70% 70% at ${seed % 2 ? "100% 0%" : "0% 0%"}, rgba(255,125,58,.55), transparent 65%), linear-gradient(200deg, #7a2808, #3a1305 75%, #160c07)`,
    mark: "text-peach",
    sub: "text-cream/75",
    dot: "bg-peach",
    line: "247,242,234",
    disc: "bg-cream text-rust",
  },
};

/** Nada sampul untuk Canvas2D (tekstur WebGL): warna literal. */
export interface ToneSpec {
  /** Warna dasar (juga dipakai sebagai warna kartu sebelum tekstur siap). */
  base: string;
  glows: [string, number, number, number][];
  mark: string | [string, string];
  sub: string;
  line: string;
  disc: string;
  discText: string;
}

/**
 * Padanan TONES untuk Canvas2D; nilai rgba disalin dari kelas Tailwind-nya.
 * Bertipe `Record<ToneName, …>` seperti TONES, jadi nada baru wajib diisi di
 * keduanya.
 */
export const TONE_SPECS: Record<ToneName, ToneSpec> = {
  ink: {
    base: "#160c07",
    glows: [
      ["rgba(255,90,31,0.55)", 0.9, 1, 0.75],
      ["rgba(122,40,8,0.7)", 0, 0, 0.6],
    ],
    mark: ["#ffc9a3", "#ff5a1f"],
    sub: "rgba(247,242,234,0.7)",
    line: "rgba(247,242,234,0.09)",
    disc: "#ff5a1f",
    discText: "#160c07",
  },
  ember: {
    base: "#ff5a1f",
    glows: [
      ["#ffc9a3", 0.2, 0.1, 0.65],
      ["#7a2808", 0.85, 1, 0.75],
    ],
    mark: "#160c07",
    sub: "rgba(22,12,7,0.75)",
    line: "rgba(22,12,7,0.09)",
    disc: "#160c07",
    discText: "#ff7d3a",
  },
  sand: {
    base: "#efe6da",
    glows: [["rgba(255,90,31,0.28)", 1, 1, 0.75]],
    mark: "#a63a0a",
    sub: "#6b5d54",
    line: "rgba(22,12,7,0.09)",
    disc: "#160c07",
    discText: "#f7f2ea",
  },
  rust: {
    base: "#3a1305",
    glows: [
      ["rgba(255,125,58,0.55)", 0.9, 0, 0.7],
      ["#7a2808", 0.1, 0.2, 0.8],
    ],
    mark: "#ffc9a3",
    sub: "rgba(247,242,234,0.75)",
    line: "rgba(247,242,234,0.09)",
    disc: "#f7f2ea",
    discText: "#7a2808",
  },
};

/**
 * Tata letak + nada sampul untuk satu slug. Tata letak "stack" butuh minimal
 * dua teknologi; proyek dengan lebih sedikit jatuh ke "corner".
 */
export function coverVariant(
  slug: string,
  tagCount: number,
): { layout: Layout; tone: ToneName } {
  const h = hash(slug);
  let layout = LAYOUTS[h % LAYOUTS.length];
  if (layout === "stack" && tagCount < 2) layout = "corner";
  // Bit yang jauh dari bit tata letak: nada dan tata letak tidak berpasangan
  // tetap.
  const tone = TONE_NAMES[(h >>> 16) % TONE_NAMES.length];
  return { layout, tone };
}

/** Hash string FNV-1a 32-bit: cukup untuk memilih varian, bukan keamanan. */
export function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Monogram dari NAMA produk — bagian judul sebelum " — " atau "(".
 *
 *   - Nama satu kata ditulis utuh bila pendek: "Payhub — Payment Aggregator"
 *     → "Payhub" (dua huruf "PP" akan kembar dengan "PPND Portal").
 *   - Nama beberapa kata: huruf awal sampai tiga kata, kecuali singkatan
 *     berhuruf kapital (2–4 huruf) yang ditulis utuh lalu mengakhiri
 *     monogram: "PPND Portal" → "PPND", "PANDI SSO (OpenID Connect)" → "PSSO",
 *     ".id Registry Meeting 2026" → "IRM".
 */
export function monogram(title: string): string {
  const name = title.split(/\s[—–-]\s|\(/)[0];
  const words = name
    .split(/[\s&—–-]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) {
    const [w] = words;
    const short = w.length <= 6 ? w : w.slice(0, 2);
    return short[0].toUpperCase() + short.slice(1);
  }
  let out = "";
  for (const w of words) {
    if (/^[\p{Lu}\p{N}]{2,4}$/u.test(w)) {
      out += w;
      break;
    }
    out += w[0].toUpperCase();
    if (out.length >= 3) break;
  }
  return out;
}

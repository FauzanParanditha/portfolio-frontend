/**
 * Tema: terang, gelap, atau ikut sistem — SATU pilihan untuk seluruh situs.
 *
 * Ada dua wilayah bertema, dengan atribut sendiri-sendiri pada <html>:
 * - area kerja (`/admin`, `/auth/*`): `data-theme`. Atribut ini juga penanda
 *   "area kerja" bagi CSS (varian `app:`/`light:` di globals.css), termasuk
 *   untuk dialog dan menu yang dirender di luar pohon halaman.
 * - situs publik (semua jalur lain, kecuali /playground): `data-site-theme`.
 *   Atribut terpisah supaya varian `app:` tidak ikut menyala di sana. Palet
 *   Ember (`.site`) membaca atribut ini; tanpa atribut tampilannya terang.
 *
 * /playground tidak bertema (token bawaan `:root`, gelap): kedua atribut
 * dicabut di sana.
 */
export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "app-theme";
export const THEME_ATTRIBUTE = "data-theme";
export const SITE_THEME_ATTRIBUTE = "data-site-theme";
const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** Awalan jalur yang bertema. Harus sejalan dengan regex di `THEME_SCRIPT`. */
const THEMED_PREFIXES = ["/admin", "/auth"] as const;

export function isThemedPath(pathname: string): boolean {
  return THEMED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
  );
}

/** Jalur yang tidak bertema sama sekali. Sejalan dengan regex di `THEME_SCRIPT`. */
const UNTHEMED_PREFIXES = ["/playground"] as const;

export type ThemeArea = "app" | "site";

/** Wilayah tema sebuah jalur: area kerja, situs publik, atau tidak bertema. */
export function themeAreaFor(pathname: string): ThemeArea | null {
  if (isThemedPath(pathname)) return "app";
  const unthemed = UNTHEMED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
  );
  return unthemed ? null : "site";
}

/** Nilai apa pun di luar tiga pilihan dianggap "ikut sistem". */
export function parseThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersLight: boolean,
): ResolvedTheme {
  if (preference === "system") return systemPrefersLight ? "light" : "dark";
  return preference;
}

/**
 * Skrip pra-paint di <head> root layout: memasang atribut tema sebelum halaman
 * digambar, supaya tidak ada satu bingkai bertema salah saat memuat.
 * Logikanya harus sama dengan `themeAreaFor`, `parseThemePreference`, dan
 * `resolveTheme` (dijaga `theme.test.ts`, yang menjalankan skrip ini).
 * Storage yang diblokir (mode privat) tidak boleh menghentikan halaman;
 * peramban tanpa matchMedia dianggap gelap, sama seperti `readSystemPrefersLight`.
 */
export const THEME_SCRIPT = `
try {
  var p = location.pathname;
  var app = /^\\/(admin|auth)(\\/|$)/.test(p);
  if (app || !/^\\/playground(\\/|$)/.test(p)) {
    var t = null;
    try { t = localStorage.getItem('${THEME_STORAGE_KEY}'); } catch (e) {}
    if (t !== 'light' && t !== 'dark') {
      t = window.matchMedia && window.matchMedia('${LIGHT_QUERY}').matches ? 'light' : 'dark';
    }
    document.documentElement.setAttribute(app ? '${THEME_ATTRIBUTE}' : '${SITE_THEME_ATTRIBUTE}', t);
  }
} catch (e) {
  /* apa pun yang gagal: biarkan tampilan bawaan, ThemeController menyusul */
}
`.trim();

/**
 * Pasang tema pada atribut wilayahnya dan cabut atribut wilayah lain; `null`
 * (atau wilayah `null`) mencabut keduanya.
 */
export function applyTheme(
  theme: ResolvedTheme | null,
  area: ThemeArea | null = "app",
): void {
  const root = document.documentElement;
  const keep = theme && area ? area : null;
  for (const [name, attr] of [
    ["app", THEME_ATTRIBUTE],
    ["site", SITE_THEME_ATTRIBUTE],
  ] as const) {
    if (keep === name) root.setAttribute(attr, theme!);
    else root.removeAttribute(attr);
  }
}

/** Pasang tema yang berlaku sekarang untuk `pathname` (pilihan + perangkat). */
export function applyThemeForPath(pathname: string): void {
  applyTheme(
    resolveTheme(readThemePreference(), readSystemPrefersLight()),
    themeAreaFor(pathname),
  );
}

// ---------------------------------------------------------------------------
// Penyimpanan pilihan — bentuknya cocok untuk useSyncExternalStore.
// ---------------------------------------------------------------------------

const listeners = new Set<() => void>();
// `undefined` = belum diubah di sesi ini; baca dari storage. Dipakai juga
// sebagai cadangan saat storage diblokir: pilihan bertahan selama halaman buka.
let chosen: ThemePreference | undefined;

export function readThemePreference(): ThemePreference {
  if (chosen !== undefined) return chosen;
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

export function writeThemePreference(preference: ThemePreference): void {
  chosen = preference;
  try {
    // "system" = tidak ada pilihan tersimpan: skrip pra-paint lalu membaca
    // preferensi perangkat.
    if (preference === "system") {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Storage diblokir: cukup di memori.
  }
  for (const listener of listeners) listener();
}

export function subscribeThemePreference(onChange: () => void): () => void {
  // Tab lain mengubah pilihan: ikuti, dan lupakan nilai di memori.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    chosen = undefined;
    onChange();
  };
  // Halaman yang dihidupkan lagi dari bfcache (tombol Back) tidak menerima
  // event storage selama beku: baca ulang, siapa tahu tab lain sudah mengubahnya.
  const onPageShow = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    chosen = undefined;
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onPageShow);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onPageShow);
  };
}

export function readSystemPrefersLight(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia(LIGHT_QUERY).matches
  );
}

/** Perangkat berganti terang/gelap (mis. otomatis saat malam): ikuti. */
export function subscribeSystemTheme(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(LIGHT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Hanya untuk test: kembalikan modul ke keadaan awal. */
export function resetThemeForTest(): void {
  chosen = undefined;
  listeners.clear();
}

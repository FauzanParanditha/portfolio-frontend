/**
 * Tema area kerja (`/admin` dan `/auth/*`): terang, gelap, atau ikut sistem.
 *
 * Halaman publik tidak bertema: punya satu tampilan sendiri ("Ember", krem &
 * bara) di bawah kelas `.site`, dan /playground memakai token bawaan `:root`
 * (gelap). Karena itu tema dipasang sebagai atribut pada <html> HANYA di
 * jalur bertema; di jalur lain atributnya dicabut.
 *
 * Atribut yang sama juga menjadi penanda "area kerja" bagi CSS (varian `app:`
 * di globals.css), termasuk untuk dialog dan menu yang dirender di luar pohon
 * halaman — kelas pada pembungkus halaman tidak akan sampai ke sana.
 */
export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "app-theme";
export const THEME_ATTRIBUTE = "data-theme";
const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** Awalan jalur yang bertema. Harus sejalan dengan regex di `THEME_SCRIPT`. */
const THEMED_PREFIXES = ["/admin", "/auth"] as const;

export function isThemedPath(pathname: string): boolean {
  return THEMED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
  );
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
 * digambar, supaya pengguna tema terang tidak melihat halaman gelap sekejap.
 * Logikanya harus sama dengan `isThemedPath`, `parseThemePreference`, dan
 * `resolveTheme` (dijaga `theme.test.ts`, yang menjalankan skrip ini).
 * Storage yang diblokir (mode privat) tidak boleh menghentikan halaman;
 * peramban tanpa matchMedia dianggap gelap, sama seperti `readSystemPrefersLight`.
 */
export const THEME_SCRIPT = `
try {
  if (/^\\/(admin|auth)(\\/|$)/.test(location.pathname)) {
    var t = null;
    try { t = localStorage.getItem('${THEME_STORAGE_KEY}'); } catch (e) {}
    if (t !== 'light' && t !== 'dark') {
      t = window.matchMedia && window.matchMedia('${LIGHT_QUERY}').matches ? 'light' : 'dark';
    }
    document.documentElement.setAttribute('${THEME_ATTRIBUTE}', t);
  }
} catch (e) {
  /* apa pun yang gagal: biarkan tampilan bawaan, ThemeController menyusul */
}
`.trim();

/** Pasang (atau cabut, bila `null`) atribut tema pada <html>. */
export function applyTheme(theme: ResolvedTheme | null): void {
  const root = document.documentElement;
  if (theme) root.setAttribute(THEME_ATTRIBUTE, theme);
  else root.removeAttribute(THEME_ATTRIBUTE);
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

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * `true` bila pengguna meminta gerak dikurangi. Selalu `false` di server dan
 * saat hidrasi — komponen yang memakainya harus aman dirender diam lebih dulu.
 * Ikut berubah bila preferensinya diganti saat halaman terbuka.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

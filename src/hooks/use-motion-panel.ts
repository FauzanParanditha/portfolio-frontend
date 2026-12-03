import { MOTION_QUERY } from "@/lib/scrollMotion";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia?.(MOTION_QUERY);
  if (!mql) return () => {};
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * `true` bila panel gerak yang digerakkan gulir sedang DIPAKAI: layar lg+ dan
 * gerak tidak dikurangi (sama dengan kelas CSS `lg:motion-safe` yang
 * menampilkannya). Saat `false` panelnya tersembunyi, jadi pendengar gulir dan
 * loop rAF-nya tidak perlu dipasang. Selalu `false` di server dan saat
 * hidrasi; ikut berubah bila ukuran layar atau preferensinya berganti.
 */
export function useMotionPanel(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(MOTION_QUERY).matches ?? false,
    () => false,
  );
}

import { useSyncExternalStore } from "react";

const QUERY = "(pointer: fine)";

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function read(): boolean {
  return (
    typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches
  );
}

/**
 * `true` bila penunjuk utama presisi (tetikus/trackpad). Di server dan
 * sebelum hidrasi `false`, jadi render awal memakai kontrol bawaan yang
 * aman untuk semua perangkat; peningkatan khusus tetikus menyusul.
 */
export function usePointerFine(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

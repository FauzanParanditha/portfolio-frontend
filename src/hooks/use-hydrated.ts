import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `false` saat render di server dan selama hidrasi, `true` sesudahnya.
 *
 * Dipakai untuk gerak yang hanya boleh dipasang di peramban: HTML dari server
 * selalu berada di keadaan akhir (terlihat penuh), jadi pengunjung tanpa
 * JavaScript tidak pernah melihat isi yang tersembunyi atau mengecil.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

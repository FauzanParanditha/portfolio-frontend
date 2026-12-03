import { vi } from "vitest";

/**
 * `matchMedia` tiruan untuk test komponen gerak: `motion` = apakah panel gerak
 * (lg+, gerak tidak dikurangi) sedang dipakai. Kueri lain tidak cocok.
 */
export function stubMotionMedia(motion = true) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: motion && query.includes("min-width: 1024px"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

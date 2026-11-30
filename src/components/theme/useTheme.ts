"use client";

import {
  readSystemPrefersLight,
  readThemePreference,
  resolveTheme,
  subscribeSystemTheme,
  subscribeThemePreference,
  writeThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";
import { useSyncExternalStore } from "react";

// Di server (dan saat hidrasi) pilihan belum diketahui: "ikut sistem" + gelap,
// sama dengan token bawaan `:root`. React menyamakan dengan nilai klien
// sesudah hidrasi tanpa peringatan ketidakcocokan.
const serverPreference = (): ThemePreference => "system";
const serverPrefersLight = () => false;

/** Pilihan tema pengguna dan tema yang akhirnya berlaku. */
export function useTheme(): {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
} {
  const preference = useSyncExternalStore(
    subscribeThemePreference,
    readThemePreference,
    serverPreference,
  );
  const systemPrefersLight = useSyncExternalStore(
    subscribeSystemTheme,
    readSystemPrefersLight,
    serverPrefersLight,
  );

  return {
    preference,
    resolved: resolveTheme(preference, systemPrefersLight),
    setPreference: writeThemePreference,
  };
}

"use client";

import {
  applyTheme,
  isThemedPath,
  readSystemPrefersLight,
  readThemePreference,
  resolveTheme,
} from "@/lib/theme";
import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { useTheme } from "./useTheme";

/**
 * Menjaga atribut tema pada <html> tetap benar sesudah halaman pertama.
 *
 * Skrip pra-paint di <head> hanya berjalan saat dokumen dimuat. Sesudah itu
 * ada tiga hal yang mengubah jawabannya, dan semuanya ditangani di sini:
 * pengguna mengganti pilihan, perangkat berganti terang/gelap, dan navigasi
 * sisi klien keluar-masuk area kerja (beranda → login → admin → beranda).
 */
export function ThemeController() {
  const pathname = usePathname();
  const { preference, resolved } = useTheme();
  const themed = isThemedPath(pathname);

  // Layout effect: atribut berubah SEBELUM paint, jadi berpindah dari beranda
  // (gelap) ke halaman login bertema terang tidak berkedip.
  useLayoutEffect(() => {
    // Nilai dibaca langsung, BUKAN dari `resolved`: saat hidrasi hook masih
    // memegang nilai server ("gelap"), dan memakainya akan menimpa atribut
    // yang sudah benar dari skrip pra-paint — pengguna tema terang melihat
    // satu bingkai gelap. `preference`/`resolved` di daftar dependensi hanya
    // pemicu supaya efek ini jalan lagi saat pilihan berubah.
    applyTheme(
      themed
        ? resolveTheme(readThemePreference(), readSystemPrefersLight())
        : null,
    );
  }, [themed, preference, resolved]);

  return null;
}

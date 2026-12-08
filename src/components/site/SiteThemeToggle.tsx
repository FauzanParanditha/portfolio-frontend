"use client";

import { useTheme } from "@/components/theme/useTheme";
import { centerOf, changeThemePreference } from "@/lib/themeTransition";
import { cn } from "@/lib/utils";
import { Moon, Sun } from "lucide-react";
import type { MouseEvent } from "react";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

/**
 * Tombol tema situs publik di pil navigasi: satu klik langsung berganti
 * terang ↔ gelap.
 *
 * Sebelum diklik, situs mengikuti perangkat ("System"). Klik menyimpan pilihan
 * eksplisit — kebalikan dari tampilan yang sedang terlihat. Kembali ke
 * "System" lewat pemilih tema di area kerja (pilihannya satu untuk seluruh
 * situs).
 *
 * Tampilan baru dibuka sebagai lingkaran dari titik klik (lihat
 * `changeThemePreference`); lewat keyboard, dari tengah tombol ini.
 */
export function SiteThemeToggle({ className }: { className?: string }) {
  const { resolved } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    // Enter/Spasi memicu click dengan koordinat 0: pakai tengah tombol.
    const origin =
      e.clientX || e.clientY
        ? { x: e.clientX, y: e.clientY }
        : centerOf(e.currentTarget);
    changeThemePreference(next, origin);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        next === "dark" ? "Switch to dark theme" : "Switch to light theme"
      }
      title={next === "dark" ? "Dark theme" : "Light theme"}
      className={cn(
        "text-cream relative flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/15",
        focusRing,
        className,
      )}
    >
      {/* Ikon = tampilan yang sedang terlihat. Keduanya selalu ada dan
          bertukar dengan putaran singkat. */}
      <Sun
        aria-hidden="true"
        className={cn(
          "absolute size-[18px] transition-[opacity,rotate,scale] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          resolved === "light"
            ? "scale-100 rotate-0 opacity-100"
            : "scale-50 -rotate-90 opacity-0",
        )}
      />
      <Moon
        aria-hidden="true"
        className={cn(
          "absolute size-[18px] transition-[opacity,rotate,scale] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          resolved === "dark"
            ? "scale-100 rotate-0 opacity-100"
            : "scale-50 rotate-90 opacity-0",
        )}
      />
    </button>
  );
}

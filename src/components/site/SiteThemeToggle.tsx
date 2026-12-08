"use client";

import { THEME_OPTIONS } from "@/components/theme/ThemeToggle";
import { useTheme } from "@/components/theme/useTheme";
import { parseThemePreference } from "@/lib/theme";
import {
  centerOf,
  changeThemePreference,
  type RevealOrigin,
} from "@/lib/themeTransition";
import { cn } from "@/lib/utils";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, Moon, Sun } from "lucide-react";
import { useRef } from "react";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

/**
 * Pemilih tema situs publik di pil navigasi: Light, Dark, atau System.
 *
 * Menu (bukan tombol yang berputar di antara tiga keadaan), sama dengan area
 * kerja: ketiga pilihan terlihat dengan namanya. Pilihan disimpan bersama area
 * kerja — satu pilihan untuk seluruh situs.
 *
 * Tampilan baru dibuka sebagai lingkaran dari titik klik (lihat
 * `changeThemePreference`); lewat keyboard, dari tengah tombol ini.
 *
 * Menu dirender lewat portal ke dalam `.site` (huruf situs ikut) dan diberi
 * `.site-fixed`: warnanya tetap seperti pil navigasi di kedua tema. Pil itu
 * memakai `backdrop-filter`, yang menjadi kotak acuan bagi elemen `fixed` di
 * dalamnya — menu di dalam pil akan salah posisi.
 */
export function SiteThemeToggle({ className }: { className?: string }) {
  const { preference, resolved } = useTheme();
  const trigger = useRef<HTMLButtonElement>(null);
  // Titik klik terakhir pada pilihan menu; kosong bila memilih lewat keyboard.
  const pointer = useRef<RevealOrigin | null>(null);
  // Portal hanya dirender saat menu terbuka (di klien), jadi aman dibaca
  // saat render; di server `document` tidak ada.
  const host =
    typeof document !== "undefined"
      ? (document.querySelector<HTMLElement>(".site") ?? document.body)
      : null;

  const current =
    THEME_OPTIONS.find((option) => option.value === preference) ??
    THEME_OPTIONS[2];

  const choose = (value: string) => {
    const origin =
      pointer.current ?? (trigger.current ? centerOf(trigger.current) : null);
    pointer.current = null;
    changeThemePreference(parseThemePreference(value), origin ?? undefined);
  };

  return (
    <Menu.Root
      modal={false}
      onOpenChange={() => {
        pointer.current = null;
      }}
    >
      <Menu.Trigger
        ref={trigger}
        aria-label={`Theme: ${current.label}`}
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
      </Menu.Trigger>
      <Menu.Portal container={host}>
        <Menu.Content
          align="end"
          sideOffset={12}
          className="finder-list site-fixed border-cream/10 text-cream z-[60] min-w-44 rounded-2xl border bg-[#1d0f08]/95 p-1.5 text-[15px] shadow-[0_30px_70px_-25px_rgba(255,90,31,0.45),0_12px_30px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl"
        >
          <Menu.Label className="text-dust px-3 pt-1.5 pb-1 font-mono text-[11px] tracking-[0.2em] uppercase">
            Theme
          </Menu.Label>
          <Menu.RadioGroup value={preference} onValueChange={choose}>
            {THEME_OPTIONS.map((option) => (
              <Menu.RadioItem
                key={option.value}
                value={option.value}
                onPointerDown={(e) => {
                  pointer.current = { x: e.clientX, y: e.clientY };
                }}
                className="data-[highlighted]:bg-ember data-[highlighted]:text-ink data-[state=checked]:text-ember-hot data-[state=checked]:data-[highlighted]:text-ink flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 outline-none"
              >
                <option.icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="grow">{option.label}</span>
                <Menu.ItemIndicator>
                  <Check aria-hidden="true" className="size-4" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

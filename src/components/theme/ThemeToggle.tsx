"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { parseThemePreference, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "./useTheme";

export const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: LucideIcon;
}[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/**
 * Pemilih tema area kerja: terang, gelap, atau ikut perangkat.
 *
 * Menu (bukan tombol yang berputar di antara tiga keadaan): ketiga pilihan
 * terlihat dengan namanya, yang sedang aktif ditandai, dan "System" tidak
 * perlu ditebak dari sebuah ikon.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { preference, resolved, setPreference } = useTheme();
  const current =
    THEME_OPTIONS.find((option) => option.value === preference) ??
    THEME_OPTIONS[2];
  // Ikon tombol = tampilan yang sedang terlihat, apa pun asal pilihannya.
  const Icon = resolved === "light" ? Sun : Moon;

  return (
    <DropdownMenu>
      {/* Area sentuh 44px. Nama tombol menyebut pilihan saat ini. */}
      <DropdownMenuTrigger
        aria-label={`Theme: ${current.label}`}
        className={cn(
          "text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-ring flex size-11 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          className,
        )}
      >
        <Icon aria-hidden="true" className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-muted-foreground text-xs font-medium">
          Theme
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={preference}
          onValueChange={(value) => setPreference(parseThemePreference(value))}
        >
          {THEME_OPTIONS.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              className="min-h-11 cursor-pointer gap-2"
            >
              <option.icon aria-hidden="true" className="size-4" />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

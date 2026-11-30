import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import Link from "next/link";
import type { ReactNode } from "react";

// Cincin fokus dari token tema: putih di tema gelap, hampir hitam di terang.
export const authFocusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Kerangka bersama halaman /auth/* (login, lupa password, reset password),
 * supaya ketiganya tampil sebagai satu keluarga dan seirama dengan situs:
 * semua warna dari token tema, jadi mengikuti pilihan terang/gelap/sistem.
 *
 * Komponen server: seluruh kerangka dan form di dalamnya sudah terlihat di
 * HTML pertama. Sebelumnya kartu login dianimasikan dari opacity 0, sehingga
 * halaman tampak kosong sampai JavaScript selesai dimuat.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="bg-background text-foreground relative flex min-h-dvh flex-col">
      {/* Cahaya tipis dari atas: memberi kedalaman tanpa menambah elemen. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,hsl(var(--foreground)/0.07),transparent)]"
      />

      <header className="relative flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className={`flex min-h-11 items-center gap-2.5 rounded-sm ${authFocusRing}`}
        >
          <BrandMark className="size-7" />
          <span className="text-sm font-semibold tracking-tight">
            PARANDITHA
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <Link
            href="/"
            className={`text-muted-foreground hover:text-foreground flex min-h-11 items-center rounded-sm px-2 text-sm transition-colors ${authFocusRing}`}
          >
            Back to site
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pt-6 pb-20">
        <div className="w-full max-w-sm">
          <div className="mb-6 space-y-2">
            <p className="eyebrow light:text-zinc-600">Admin</p>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description ? (
              <p className="text-muted-foreground text-sm leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>

          <div className="border-border bg-card light:shadow-sm rounded-xl border p-6">
            {children}
          </div>

          {footer ? (
            <div className="text-muted-foreground mt-6 text-sm">{footer}</div>
          ) : null}
        </div>
      </main>
    </div>
  );
}

/** Tautan teks di dalam kerangka auth (kaki kartu, pesan). */
export function AuthLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`text-foreground decoration-muted-foreground/60 hover:decoration-foreground inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 transition-colors ${authFocusRing}`}
    >
      {children}
    </Link>
  );
}

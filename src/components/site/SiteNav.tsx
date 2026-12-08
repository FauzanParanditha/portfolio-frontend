"use client";

import { BrandMark } from "@/components/BrandMark";
import { SiteThemeToggle } from "@/components/site/SiteThemeToggle";
import { cn } from "@/lib/utils";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Navigasi publik: pil kaca gelap yang mengambang di atas halaman.
 *
 * Tautan bagian beranda ditulis `/#...` supaya juga berfungsi dari /projects
 * dan halaman detail. `/playground` membawa three.js, jadi tidak di-prefetch
 * hanya karena tautannya terlihat.
 *
 * Di ponsel, tautan pindah ke panel yang membuka di dalam pil yang sama
 * (disclosure, bukan modal: tanpa focus trap, Escape menutup).
 *
 * Pil tetap gelap di kedua tema situs (`.site-fixed`): ia mengambang di atas
 * bagian terang maupun gelap, jadi tidak perlu ikut berganti.
 */
const LINKS: { name: string; href: string; prefetch?: false }[] = [
  // Seragam dengan menu beranda lain: "Work" menuju bagian Selected work di
  // beranda. Indeks semua proyek tetap terjangkau dari bagian itu
  // ("All 12 projects").
  { name: "Work", href: "/#work" },
  { name: "Stack", href: "/#stack" },
  { name: "Playground", href: "/playground", prefetch: false },
];

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Tautan bagian beranda (`/#…`) tidak pernah "halaman aktif"; hanya
  // tautan ke halaman sungguhan (mis. /playground) yang bisa.
  const isCurrent = (href: string) =>
    !href.includes("#") &&
    (pathname === href || Boolean(pathname?.startsWith(href + "/")));

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-4">
      <div
        className={cn(
          "site-fixed border-cream/10 bg-ink/90 text-cream pointer-events-auto w-full max-w-[920px] border shadow-[0_20px_50px_-24px_rgba(22,12,7,0.65)] backdrop-blur-xl transition-[border-radius] duration-300",
          open ? "rounded-[1.75rem]" : "rounded-full",
        )}
      >
        <div className="flex h-14 items-center justify-between gap-3 pr-2 pl-2 sm:pl-3">
          <Link
            href="/"
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-full pr-3 pl-1",
              focusRing,
            )}
          >
            <BrandMark className="size-8" />
            <span className="text-[15px] font-semibold tracking-tight">
              Paranditha
            </span>
          </Link>

          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {LINKS.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    prefetch={link.prefetch}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className={cn(
                      "text-cream/75 hover:text-cream aria-[current=page]:text-cream flex min-h-11 items-center rounded-full px-4 text-[15px] transition-colors aria-[current=page]:bg-white/10",
                      focusRing,
                    )}
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1">
            <SiteThemeToggle />
            <Link
              href="/#contact"
              className={cn(
                "bg-cream text-ink hover:bg-peach group hidden min-h-11 items-center gap-1.5 rounded-full px-5 text-[15px] font-medium transition-colors duration-300 sm:flex",
                focusRing,
              )}
            >
              Get in touch
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
              />
            </Link>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="menu-situs"
              aria-label={open ? "Close menu" : "Open menu"}
              className={cn(
                "text-cream flex size-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/15 md:hidden",
                focusRing,
              )}
            >
              {open ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Selalu dirender (atribut `hidden`, bukan dilepas dari DOM) supaya
            `aria-controls` menunjuk elemen yang memang ada. */}
        <nav
          id="menu-situs"
          aria-label="Main"
          hidden={!open}
          className="border-cream/10 border-t px-2 pt-2 pb-3 md:hidden"
        >
          <ul className="flex flex-col">
            {[...LINKS, { name: "Get in touch", href: "/#contact" }].map(
              (link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    prefetch={"prefetch" in link ? link.prefetch : undefined}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className={cn(
                      "hover:bg-cream/10 flex min-h-12 items-center justify-between rounded-2xl px-4 text-lg font-medium",
                      focusRing,
                    )}
                  >
                    {link.name}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="text-dust size-4"
                    />
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}

"use client";

import { useStickyStep } from "@/hooks/use-sticky-step";
import { cn } from "@/lib/utils";
import { GithubIcon } from "@/components/icons/BrandIcons";
import { ArrowRight, ArrowUpRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import type { FocusEvent, ReactNode } from "react";

/** Data satu proyek yang dibutuhkan indeks (sudah dipangkas di server). */
export interface IndexItem {
  slug: string;
  title: string;
  category?: string;
  timeline?: string;
  role?: string;
  shortDesc: string;
  tags: string[];
  /** Hasil pertama dari `results` proyek, bila ada. */
  result?: string;
  /** Tautan luar yang sudah disaring (http/https saja). */
  repoUrl?: string;
  demoUrl?: string;
}

/** Jarak guliran per proyek. Kecil, supaya indeks tidak memanjangkan halaman. */
export const INDEX_STEP = "26svh";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Indeks menempel untuk layar lebar (lihat ProjectIndex untuk kapan ia
 * dipakai).
 *
 * Nama di kiri adalah TAUTAN SUNGGUHAN ke halaman detail proyek: itu tujuan
 * yang paling berguna (dan satu-satunya yang berarti bagi pembaca layar dan
 * tanpa JavaScript). Bila tautan difokus dengan keyboard, halaman digulir ke
 * posisi proyek itu di indeks, jadi sampul dan meta mengikuti fokus; klik
 * tetikus langsung membuka detailnya.
 */
export function ProjectIndexSticky({
  items,
  covers,
  label,
  cta,
}: {
  items: IndexItem[];
  /** Satu sampul (node dari server) per item, urutan sama. */
  covers: ReactNode[];
  label: string;
  cta?: { href: string; label: string };
}) {
  const { active, containerRef, containerStyle, markerProps, scrollToStep } =
    useStickyStep(items.length, INDEX_STEP);

  const onFocus = (i: number) => (e: FocusEvent<HTMLAnchorElement>) => {
    // Hanya fokus keyboard: klik tetikus juga memfokus tautan sesaat sebelum
    // berpindah halaman, dan di situ menggulir hanya mengganggu.
    if (e.currentTarget.matches(":focus-visible")) scrollToStep(i);
  };

  return (
    <div ref={containerRef} className="relative" style={containerStyle}>
      {items.map((item, i) => (
        <div key={item.slug} {...markerProps(i)} />
      ))}

      <div className="sticky top-0 mx-auto grid h-svh w-full max-w-[1400px] grid-cols-12 grid-rows-[auto_minmax(0,1fr)_auto] gap-x-10 overflow-hidden px-14 pt-28 pb-10">
        {/* Baris atas: judul + tautan, penghitung raksasa. */}
        <div className="relative z-20 col-span-5 row-start-1 self-start">
          <h2 className="text-[clamp(2rem,3vw,3rem)] leading-none font-semibold tracking-[-0.045em]">
            {label}
          </h2>
          {cta ? (
            <Link
              href={cta.href}
              className="text-clay hover:text-ink group focus-visible:outline-clay mt-3 inline-flex min-h-11 items-center gap-2 rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {cta.label}
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          ) : null}
        </div>
        <p
          aria-hidden="true"
          className="text-ink/15 col-span-7 col-start-6 row-start-1 self-start text-right text-[clamp(4.5rem,8.5vw,8.5rem)] leading-[0.8] font-light tracking-[-0.06em] tabular-nums"
        >
          {pad(active + 1)}
          <span className="mx-[0.18em] inline-block h-[0.06em] w-[0.9em] translate-y-[-0.26em] bg-current align-middle" />
          {pad(items.length)}
        </p>

        {/* Kiri: daftar nama — tautan ke detail proyek. */}
        <nav
          aria-label={`${label}: projects`}
          className="relative z-20 col-span-3 row-start-2 self-center"
        >
          <ol className="flex flex-col">
            {items.map((item, i) => (
              <li key={item.slug}>
                <Link
                  href={`/projects/${item.slug}`}
                  aria-current={i === active ? "true" : undefined}
                  onFocus={onFocus(i)}
                  className={cn(
                    "focus-visible:outline-clay -mx-2 flex min-h-9 items-center rounded-lg px-2 text-[15px] leading-tight transition-colors duration-300 focus-visible:outline-2",
                    i === active
                      ? "text-ink font-semibold"
                      : "text-ink/35 hover:text-ink/70",
                  )}
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        {/* Tengah: sampul aktif; sebelum dan sesudahnya samar di latar. */}
        <div className="relative z-10 col-span-6 col-start-4 row-start-2 h-full max-h-[48svh] min-h-0 self-center">
          {items.map((item, i) => {
            const offset = i - active;
            return (
              <Link
                key={item.slug}
                href={`/projects/${item.slug}`}
                // Pintasan tetikus saja; tautan yang sama sudah ada di daftar.
                tabIndex={-1}
                aria-hidden="true"
                className={cn(
                  "group absolute inset-0 overflow-hidden rounded-[1.75rem] transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  offset === 0 &&
                    "z-10 opacity-100 shadow-[0_40px_80px_-40px_rgba(80,30,5,0.45)]",
                  offset === -1 &&
                    "pointer-events-none -translate-x-[6%] -translate-y-[64%] scale-50 opacity-20 blur-[2px]",
                  offset === 1 &&
                    "pointer-events-none translate-x-[66%] -translate-y-[14%] scale-50 opacity-20 blur-[2px]",
                  Math.abs(offset) > 1 &&
                    "pointer-events-none scale-90 opacity-0",
                )}
              >
                <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
                  {covers[i]}
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bawah kiri: nama proyek aktif, sangat besar. Hiasan — namanya sudah
            dibaca di daftar. */}
        <div
          aria-hidden="true"
          className="relative z-20 col-span-9 row-start-3 grid self-end"
        >
          {items.map((item, i) => (
            <p
              key={item.slug}
              className={cn(
                "col-start-1 row-start-1 line-clamp-2 self-end text-[clamp(3rem,5vw,5.25rem)] leading-[0.92] font-semibold tracking-[-0.05em] text-balance transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                i === active
                  ? "translate-y-0 opacity-100"
                  : "translate-y-4 opacity-0",
              )}
            >
              {item.title}
            </p>
          ))}
        </div>

        {/* Kanan: meta proyek aktif. Yang tidak aktif `invisible`, jadi tautan
            "View case"-nya juga keluar dari urutan fokus. */}
        <div className="relative z-20 col-span-3 col-start-10 row-span-2 row-start-2 grid self-end">
          {items.map((item, i) => (
            <div
              key={item.slug}
              className={cn(
                "col-start-1 row-start-1 self-end transition-[opacity,visibility] duration-500",
                i === active ? "visible opacity-100" : "invisible opacity-0",
              )}
            >
              <p className="border-ink/15 text-clay flex justify-between gap-4 border-b pb-3 font-mono text-[11px] tracking-[0.16em] uppercase">
                <span>{item.timeline ?? ""}</span>
                <span className="text-right">{item.category ?? "Project"}</span>
              </p>
              {item.role ? (
                <p className="text-ink mt-3 text-sm font-medium">{item.role}</p>
              ) : null}
              <p className="text-stone mt-2 line-clamp-4 text-[15px] leading-relaxed">
                {item.shortDesc}
              </p>
              {item.result ? (
                <p className="text-ink mt-3 text-sm font-semibold">
                  {item.result}
                </p>
              ) : null}
              {item.tags.length > 0 ? (
                <p className="text-ink/60 mt-3 text-[13px]">
                  {item.tags.slice(0, 4).join(" · ")}
                </p>
              ) : null}
              <div className="mt-5 flex items-center gap-2">
                <Link
                  href={`/projects/${item.slug}`}
                  className="bg-ink text-cream hover:bg-rust group/cta focus-visible:outline-clay inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  View case
                  <span className="sr-only">: {item.title}</span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-300 group-hover/cta:rotate-45"
                  />
                </Link>
                <ExternalLinks item={item} />
              </div>
            </div>
          ))}
        </div>

        {/* Garis kemajuan tipis di tepi bawah panel. */}
        <div
          aria-hidden="true"
          className="bg-ink/10 absolute inset-x-14 bottom-6 h-px"
        >
          <div
            className="bg-ember h-full origin-left transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ transform: `scaleX(${(active + 1) / items.length})` }}
          />
        </div>
      </div>
    </div>
  );
}

/** Kode sumber dan demo, bila proyeknya punya. */
export function ExternalLinks({ item }: { item: IndexItem }) {
  const cls =
    "border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay relative z-10 flex size-11 items-center justify-center rounded-full border transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2";
  return (
    <>
      {item.repoUrl ? (
        <a
          href={item.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Source code for ${item.title}`}
          className={cls}
        >
          <GithubIcon className="size-4" aria-hidden="true" />
        </a>
      ) : null}
      {item.demoUrl ? (
        <a
          href={item.demoUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Live demo of ${item.title}`}
          className={cls}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      ) : null}
    </>
  );
}

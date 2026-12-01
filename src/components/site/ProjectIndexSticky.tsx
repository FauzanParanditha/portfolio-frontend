"use client";

import { GithubIcon } from "@/components/icons/BrandIcons";
import { useStickyStep } from "@/hooks/use-sticky-step";
import { cn } from "@/lib/utils";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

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

/**
 * Jarak guliran per proyek. Setengah layar: cukup lama untuk membaca meta dan
 * melihat dek berpindah, tanpa membuat indeks terasa tak berujung.
 */
export const INDEX_STEP = "50svh";

const pad = (n: number) => String(n).padStart(2, "0");
const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";

/**
 * Indeks menempel /projects untuk layar lebar (lihat ProjectIndex untuk kapan
 * ia dipakai). Halaman digulir biasa; yang bergerak hanya isi panelnya:
 *
 *   - Sampul sebagai DEK: proyek baru naik dan sedikit membesar ke depan,
 *     yang lama mundur menjadi kartu hantu di belakang. Kartu hantu
 *     (sebelum/sesudah) juga bergeser pelan mengikuti guliran — parallax dari
 *     variabel CSS `--f` (posisi di antara dua proyek, −0,5…0,5) yang ditulis
 *     pendengar `scroll` pasif, tanpa render ulang React.
 *   - Penghitung bergulir seperti odometer.
 *   - Nama besar muncul per kata dari bawah topeng; meta memudar masuk
 *     bertahap.
 *   - Penanda bara meluncur ke nama aktif di daftar.
 *
 * Semua gerak memakai transform/opacity. Bila pengguna meminta gerak
 * dikurangi, tampilan ini tidak dipakai sama sekali (daftar biasa).
 *
 * Nama di kiri adalah TAUTAN SUNGGUHAN ke halaman detail proyek. Bila difokus
 * dengan keyboard, halaman digulir ke posisi proyek itu di indeks.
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
  const panelRef = useRef<HTMLDivElement>(null);
  useScrollFraction(containerRef, panelRef, items.length);
  const current = items[active] ?? items[0];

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

      <div
        ref={panelRef}
        className="sticky top-0 mx-auto grid h-svh w-full max-w-[1400px] grid-cols-12 grid-rows-[auto_minmax(0,1fr)_auto] gap-x-10 overflow-hidden px-14 pt-28 pb-10"
      >
        {/* Baris atas: judul + tautan, penghitung odometer. */}
        <div className="relative z-20 col-span-5 row-start-1 self-start">
          <h2 className="text-[clamp(2rem,3vw,3rem)] leading-none font-semibold tracking-[-0.045em]">
            {label}
          </h2>
          {cta ? (
            <Link
              href={cta.href}
              className="text-clay hover:text-ink focus-visible:outline-clay mt-3 inline-flex min-h-11 items-center gap-2 rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {cta.label}
            </Link>
          ) : null}
        </div>
        <p
          aria-hidden="true"
          data-testid="index-counter"
          data-value={`${pad(active + 1)}-${pad(items.length)}`}
          className="text-ink/15 col-span-7 col-start-6 row-start-1 flex items-center justify-end self-start text-[clamp(4.5rem,8.5vw,8.5rem)] leading-none font-light tracking-[-0.06em] tabular-nums"
        >
          <Odometer value={pad(active + 1)} />
          <span className="mx-[0.18em] inline-block h-[0.06em] w-[0.9em] bg-current" />
          <span>{pad(items.length)}</span>
        </p>

        {/* Kiri: daftar nama — tautan ke detail proyek — dengan penanda bara
            yang meluncur ke baris aktif. */}
        <ActiveList
          items={items}
          active={active}
          label={label}
          onFocus={onFocus}
        />

        {/* Tengah: dek sampul. */}
        <div className="relative z-10 col-span-6 col-start-4 row-start-2 h-full max-h-[48svh] min-h-0 self-center">
          {items.map((item, i) => (
            <DeckCard
              key={item.slug}
              href={`/projects/${item.slug}`}
              offset={i - active}
            >
              {covers[i]}
            </DeckCard>
          ))}
        </div>

        {/* Bawah kiri: nama proyek aktif, per kata dari bawah topeng. Hiasan —
            namanya sudah dibaca di daftar. Tinggi tetap dua baris supaya
            dek di atasnya tidak berubah ukuran. */}
        <div
          aria-hidden="true"
          className="relative z-20 col-span-9 row-start-3 flex h-[1.9em] items-end self-end text-[clamp(3rem,5vw,5.25rem)]"
        >
          <p
            key={current.slug}
            className="line-clamp-2 leading-[0.92] font-semibold tracking-[-0.05em]"
          >
            {current.title.split(" ").map((word, i) => (
              <span key={i}>
                <span className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
                  <span
                    className="index-word inline-block"
                    style={{ animationDelay: `${i * 55}ms` }}
                  >
                    {word}
                  </span>
                </span>{" "}
              </span>
            ))}
          </p>
        </div>

        {/* Kanan: meta proyek aktif, memudar masuk bertahap. Hanya proyek
            aktif yang dirender, jadi hanya satu "View case" yang bisa
            difokus. */}
        <div
          key={current.slug}
          className="relative z-20 col-span-3 col-start-10 row-span-2 row-start-2 self-end"
        >
          <Meta item={current} />
        </div>

        {/* Garis kemajuan tipis di tepi bawah panel. */}
        <div
          aria-hidden="true"
          className="bg-ink/10 absolute inset-x-14 bottom-6 h-px"
        >
          <div
            className={cn(
              "bg-ember h-full origin-left transition-transform duration-700",
              EASE,
            )}
            style={{ transform: `scaleX(${(active + 1) / items.length})` }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Tulis `--f` (posisi di antara dua proyek, −0,5…0,5) ke panel tiap bingkai
 * guliran. Hanya gaya yang berubah; React tidak dirender ulang.
 */
function useScrollFraction(
  containerRef: RefObject<HTMLDivElement | null>,
  panelRef: RefObject<HTMLDivElement | null>,
  count: number,
) {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = containerRef.current;
      const panel = panelRef.current;
      if (!box || !panel || count < 2) return;
      const step = (box.offsetHeight - window.innerHeight) / (count - 1);
      if (step <= 0) return;
      const p = Math.min(
        count - 1,
        Math.max(0, -box.getBoundingClientRect().top / step),
      );
      panel.style.setProperty("--f", (p - Math.round(p)).toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [containerRef, panelRef, count]);
}

/**
 * Satu kartu dek. Posisi diskret (depan/hantu) berpindah dengan transisi;
 * parallax kontinu (`--f`) dipasang di pembungkus terpisah tanpa transisi,
 * supaya keduanya tidak saling memperlambat.
 */
function DeckCard({
  offset,
  href,
  children,
}: {
  offset: number;
  href: string;
  children: ReactNode;
}) {
  // Kartu di belakang naik sedikit tiap lapis; kartu berikutnya menunggu di
  // kanan, di atas meta (tidak menimpa teksnya). Kecepatan parallax berbeda
  // per lapis = kesan kedalaman.
  const state =
    offset === 0
      ? "z-30 translate-y-0 scale-100 opacity-100 shadow-[0_40px_80px_-40px_rgba(80,30,5,0.5)]"
      : offset === -1
        ? "z-20 -translate-y-[13%] scale-[0.86] opacity-45 brightness-75 pointer-events-none"
        : offset === -2
          ? "z-10 -translate-y-[23%] scale-[0.74] opacity-20 brightness-60 pointer-events-none"
          : offset === 1
            ? "z-0 translate-x-[64%] -translate-y-[10%] scale-[0.46] opacity-25 blur-[2px] pointer-events-none"
            : offset < 0
              ? "z-0 -translate-y-[30%] scale-[0.66] opacity-0 pointer-events-none"
              : "z-0 translate-x-[80%] translate-y-[10%] scale-[0.36] opacity-0 pointer-events-none";
  const parallax: CSSProperties | undefined =
    offset === 0
      ? undefined
      : {
          transform: `translate3d(0, calc(var(--f, 0) * ${offset < 0 ? -70 : 90}px), 0)`,
        };

  return (
    <div className="absolute inset-0" style={parallax}>
      <Link
        href={href}
        // Pintasan tetikus saja; tautan yang sama sudah ada di daftar.
        tabIndex={-1}
        aria-hidden="true"
        data-deck={offset === 0 ? "front" : offset}
        className={cn(
          "group absolute inset-0 overflow-hidden rounded-[1.75rem] transition-[opacity,transform,filter] duration-[900ms] will-change-transform",
          EASE,
          state,
        )}
      >
        <div
          className={cn(
            "absolute inset-0 transition-transform duration-700 group-hover:scale-[1.03]",
            EASE,
          )}
        >
          {children}
        </div>
      </Link>
    </div>
  );
}

/** Dua digit yang bergulir vertikal ke nilai barunya. */
function Odometer({ value }: { value: string }) {
  return (
    <span className="inline-flex">
      {value.split("").map((ch, i) => (
        <span
          key={i}
          className="relative inline-block h-[1em] overflow-hidden leading-none"
        >
          <span
            className={cn(
              "block transition-transform duration-700 motion-reduce:transition-none",
              EASE,
            )}
            style={{ transform: `translateY(-${Number(ch) * 10}%)` }}
          >
            {DIGITS.map((d) => (
              <span key={d} className="block h-[1em]">
                {d}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Daftar nama + penanda bara yang meluncur ke baris aktif. */
function ActiveList({
  items,
  active,
  label,
  onFocus,
}: {
  items: IndexItem[];
  active: number;
  label: string;
  onFocus: (i: number) => (e: FocusEvent<HTMLAnchorElement>) => void;
}) {
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const [marker, setMarker] = useState({ top: 0, height: 0 });

  // Diukur dari baris sungguhan: nama panjang bisa terbungkus dua baris.
  useLayoutEffect(() => {
    const el = links.current[active];
    if (el) setMarker({ top: el.offsetTop, height: el.offsetHeight });
  }, [active, items.length]);

  return (
    <nav
      aria-label={`${label}: projects`}
      className="relative z-20 col-span-3 row-start-2 self-center"
    >
      <span
        aria-hidden="true"
        data-testid="index-marker"
        className={cn(
          "absolute top-0 -left-5 flex w-3 items-center transition-[transform,height] duration-500",
          EASE,
        )}
        style={{
          transform: `translateY(${marker.top}px)`,
          height: marker.height,
        }}
      >
        <span className="bg-ember h-[60%] w-[3px] rounded-full shadow-[0_0_12px_rgba(255,90,31,0.6)]" />
      </span>
      <ol className="relative flex flex-col">
        {items.map((item, i) => (
          <li key={item.slug}>
            <Link
              ref={(el) => {
                links.current[i] = el;
              }}
              href={`/projects/${item.slug}`}
              aria-current={i === active ? "true" : undefined}
              onFocus={onFocus(i)}
              className={cn(
                "focus-visible:outline-clay -mx-2 flex min-h-9 items-center rounded-lg px-2 text-[15px] leading-tight transition-[color,transform] duration-500 focus-visible:outline-2",
                EASE,
                i === active
                  ? "text-ink translate-x-1 font-semibold"
                  : "text-ink/35 hover:text-ink/70",
              )}
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Meta proyek aktif; tiap baris memudar masuk dengan jeda bertahap. */
function Meta({ item }: { item: IndexItem }) {
  let n = 0;
  const d = () => ({ animationDelay: `${120 + n++ * 70}ms` });
  return (
    <>
      <p
        className="index-meta border-ink/15 text-clay flex justify-between gap-4 border-b pb-3 font-mono text-[11px] tracking-[0.16em] uppercase"
        style={d()}
      >
        <span>{item.timeline ?? ""}</span>
        <span className="text-right">{item.category ?? "Project"}</span>
      </p>
      {item.role ? (
        <p className="index-meta text-ink mt-3 text-sm font-medium" style={d()}>
          {item.role}
        </p>
      ) : null}
      <p
        className="index-meta text-stone mt-2 line-clamp-4 text-[15px] leading-relaxed"
        style={d()}
      >
        {item.shortDesc}
      </p>
      {item.result ? (
        <p
          className="index-meta text-ink mt-3 text-sm font-semibold"
          style={d()}
        >
          {item.result}
        </p>
      ) : null}
      {item.tags.length > 0 ? (
        <p className="index-meta text-ink/60 mt-3 text-[13px]" style={d()}>
          {item.tags.slice(0, 4).join(" · ")}
        </p>
      ) : null}
      <div className="index-meta mt-5 flex items-center gap-2" style={d()}>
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
    </>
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

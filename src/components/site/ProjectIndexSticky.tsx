"use client";

import { GithubIcon } from "@/components/icons/BrandIcons";
import {
  ANCHOR_SHIFT,
  BASE_WIDTH,
  CARD_H,
  CARD_W,
  PERSPECTIVE,
  cardPose,
  listOpacity,
} from "@/lib/helix";
import { lerpFactor, MOTION_QUERY, plateau } from "@/lib/scrollMotion";
import { Odometer } from "@/components/site/Odometer";
import { useMotionPanel } from "@/hooks/use-motion-panel";
import { cn } from "@/lib/utils";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  useCallback,
  useEffect,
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
 * Jarak guliran per proyek. Setengah layar; seperempatnya adalah jeda (kartu
 * diam di depan), sisanya perpindahan.
 */
export const INDEX_STEP_SVH = 50;
/** Faktor lerp per bingkai 60 fps: penghalusan visual, mirip guliran halus. */
const SMOOTH = 0.12;

const pad = (n: number) => String(n).padStart(2, "0");
const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";

/**
 * Indeks menempel /projects untuk layar lebar (lihat ProjectIndex untuk kapan
 * ia dipakai) — sampul berputar di HELIKS (lihat src/lib/helix.ts).
 *
 * Guliran halaman tetap native; tidak ada yang dibajak. Satu kemajuan `p`
 * (0…n−1) dihitung dari posisi gulir di dalam kontainer, dipetakan dengan
 * jeda di sekitar tiap proyek, lalu DIHALUSKAN secara visual dengan lerp per
 * requestAnimationFrame. Setiap bingkai hanya menulis `transform` dan
 * `opacity` langsung ke DOM (kedalaman lewat lapisan gelap + kabut, bukan
 * `filter: blur`) — React baru dirender ulang bila proyek di depan berganti
 * (penghitung, nama, meta). Posisi baris daftar diukur sekali (dan saat
 * ukurannya berubah), bukan dibaca ulang tiap bingkai.
 *
 * Loop rAF hanya berjalan selama kemajuan visual belum sampai ke targetnya.
 *
 * Nama di kiri adalah TAUTAN SUNGGUHAN ke halaman detail. Daftarnya bergeser
 * mengikuti `p` sehingga nama aktif selalu di posisi tegak yang sama. Bila
 * nama difokus dengan keyboard, halaman digulir ke posisi proyek itu.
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
  const n = items.length;
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const shades = useRef<(HTMLDivElement | null)[]>([]);
  const hazes = useRef<(HTMLDivElement | null)[]>([]);
  // Panel ini hanya tampil di lg+ dengan gerak penuh; di luar itu tidak ada
  // pendengar gulir atau loop.
  const motion = useMotionPanel();
  // Identitas daftar: hasil pencarian lain dengan jumlah sama tetap memicu
  // pemasangan ulang (ukur ulang + gambar ulang).
  const listKey = items.map((it) => it.slug).join("|");
  const listRef = useRef<HTMLOListElement>(null);
  const rows = useRef<(HTMLLIElement | null)[]>([]);

  /** Jarak guliran satu proyek dalam px, dari tinggi kontainer yang dirender. */
  const stepPx = useCallback(() => {
    const box = containerRef.current;
    if (!box || n < 2) return 0;
    return Math.max(0, (box.offsetHeight - window.innerHeight) / (n - 1));
  }, [n]);

  useEffect(() => {
    if (!motion) return;
    const raf =
      typeof window.requestAnimationFrame === "function"
        ? window.requestAnimationFrame.bind(window)
        : (cb: FrameRequestCallback) =>
            window.setTimeout(() => cb(performance.now()), 16);
    const caf =
      typeof window.cancelAnimationFrame === "function"
        ? window.cancelAnimationFrame.bind(window)
        : window.clearTimeout.bind(window);

    let visual = 0;
    let target = 0;
    let scale = 1;
    let frame = 0;
    let last = 0;
    let shown = -1;
    /** Titik tengah tiap baris daftar + jangkar, diukur di luar bingkai. */
    let centers: number[] = [];
    let anchor = 0;
    const measureRows = () => {
      const list = listRef.current;
      centers = rows.current.map((r) =>
        r ? r.offsetTop + r.offsetHeight / 2 : 0,
      );
      anchor = (list?.parentElement?.clientHeight ?? 0) / 2;
    };

    const readTarget = () => {
      const box = containerRef.current;
      const step = stepPx();
      if (!box || step <= 0) return 0;
      const raw = Math.min(
        n - 1,
        Math.max(0, -box.getBoundingClientRect().top / step),
      );
      return plateau(raw);
    };

    // Skala mengikuti lebar KONTEN, bukan layar: di atas 1440 px kontainer
    // teks berhenti melebar (max-w 1400), jadi heliks yang ikut membesar akan
    // bergeser keluar dari kolomnya dan kartu depan menimpa daftar nama.
    const readScale = () => {
      const stage = stageRef.current;
      scale =
        Math.min(stage?.clientWidth || BASE_WIDTH, BASE_WIDTH) / BASE_WIDTH;
      stage?.style.setProperty("--hx", String(scale));
    };

    /** Tulis pose semua kartu dan daftar untuk kemajuan visual `p`. */
    const paint = (p: number) => {
      for (let i = 0; i < n; i++) {
        const el = cards.current[i];
        if (!el) continue;
        const pose = cardPose(i - p, scale);
        if (!pose.visible) {
          if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
          continue;
        }
        el.style.visibility = "visible";
        el.style.transform = pose.transform;
        el.style.opacity = pose.opacity.toFixed(3);
        el.style.zIndex = String(100 - Math.round(Math.abs(i - p) * 10));
        const shade = shades.current[i];
        if (shade) shade.style.opacity = pose.shade.toFixed(3);
        const haze = hazes.current[i];
        if (haze) haze.style.opacity = pose.haze.toFixed(3);
      }

      // Daftar: nama aktif tetap di tengah tegak daftar.
      const list = listRef.current;
      if (list && centers.length === n) {
        const lo = Math.max(0, Math.min(n - 1, Math.floor(p)));
        const hi = Math.min(n - 1, lo + 1);
        const center = centers[lo] + (centers[hi] - centers[lo]) * (p - lo);
        list.style.transform = `translate3d(0, ${(anchor - center).toFixed(1)}px, 0)`;
        for (let i = 0; i < n; i++) {
          const row = rows.current[i];
          if (row) row.style.opacity = listOpacity(i - p).toFixed(3);
        }
      }

      const front = Math.round(p);
      if (front !== shown) {
        shown = front;
        setActive(front);
      }
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? now - last : 16.7;
      last = now;
      visual += (target - visual) * lerpFactor(SMOOTH, dt);
      if (Math.abs(target - visual) < 0.0005) visual = target;
      paint(visual);
      if (visual !== target) frame = raf(tick);
      else last = 0;
    };

    const onScroll = () => {
      if (document.hidden) return;
      const box = containerRef.current;
      if (box) {
        // Jauh dari layar: tidak ada yang perlu digambar.
        const r = box.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        if (r.bottom < -vh || r.top > vh * 1.5) return;
      }
      target = readTarget();
      if (!frame) frame = raf(tick);
    };
    const onResize = () => {
      readScale();
      measureRows();
      onScroll();
    };
    const ro =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            measureRows();
            paint(visual);
          });
    if (ro && listRef.current) ro.observe(listRef.current);
    const onVis = () => {
      if (!document.hidden) onScroll();
    };

    readScale();
    measureRows();
    // Muat pertama (atau kembali dengan Back ke tengah indeks): langsung di
    // posisinya, tanpa berputar dari awal.
    target = visual = readTarget();
    paint(visual);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (frame) caf(frame);
      ro?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
    // `listKey`: daftar lain dengan jumlah sama tetap diukur dan digambar
    // ulang.
  }, [motion, n, listKey, stepPx]);

  /** Gulir (seketika) ke posisi proyek `i` — di tengah jedanya. */
  const scrollToStep = (i: number) => {
    const box = containerRef.current;
    if (!box) return;
    const top = box.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + i * stepPx(), behavior: "instant" });
  };

  const onFocus = (i: number) => (e: FocusEvent<HTMLAnchorElement>) => {
    // Hanya fokus keyboard: klik tetikus juga memfokus tautan sesaat sebelum
    // berpindah halaman, dan di situ menggulir hanya mengganggu.
    if (e.currentTarget.matches(":focus-visible")) scrollToStep(i);
  };

  const current = items[active] ?? items[0];
  const cardSize: CSSProperties = {
    width: `calc(${CARD_W}px * var(--hx, 1))`,
    height: `calc(${CARD_H}px * var(--hx, 1))`,
    marginLeft: `calc(${-CARD_W / 2}px * var(--hx, 1))`,
    marginTop: `calc(${-CARD_H / 2}px * var(--hx, 1))`,
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      style={{
        height: `calc(100svh + ${Math.max(0, n - 1)} * ${INDEX_STEP_SVH}svh)`,
      }}
      data-testid="helix-container"
    >
      <div className="sticky top-0 h-svh w-full overflow-hidden">
        {/* Panggung heliks, selebar layar, di belakang teks. */}
        <div
          ref={stageRef}
          aria-hidden="true"
          className="absolute inset-0 z-0"
          style={{
            perspective: `calc(${PERSPECTIVE}px * var(--hx, 1))`,
            // Pusat heliks = 3% kanan dari tengah panggung selebar 1440,
            // ditambatkan ke tengah halaman supaya di layar lebar posisinya
            // tetap sejajar dengan kontainer teks.
            perspectiveOrigin: `calc(50% + ${ANCHOR_SHIFT}px * var(--hx, 1)) 50%`,
          }}
        >
          {items.map((item, i) => (
            <div
              key={item.slug}
              ref={(el) => {
                cards.current[i] = el;
              }}
              data-card={i}
              className="absolute top-1/2 will-change-transform"
              style={{
                ...cardSize,
                left: `calc(50% + ${ANCHOR_SHIFT}px * var(--hx, 1))`,
                visibility: Math.abs(i - active) > 3.5 ? "hidden" : undefined,
              }}
            >
              <Link
                href={`/projects/${item.slug}`}
                // Pintasan tetikus saja; tautan yang sama sudah ada di daftar.
                tabIndex={-1}
                aria-hidden="true"
                className={cn(
                  "group absolute inset-0 overflow-hidden rounded-[1.5rem] shadow-[0_40px_80px_-40px_rgba(80,30,5,0.45)]",
                  i === active ? "pointer-events-auto" : "pointer-events-none",
                )}
              >
                <div
                  className={cn(
                    "absolute inset-0 transition-transform duration-700 group-hover:scale-[1.03]",
                    EASE,
                  )}
                >
                  {covers[i]}
                </div>
                <div
                  ref={(el) => {
                    shades.current[i] = el;
                  }}
                  className="bg-ink pointer-events-none absolute inset-0 opacity-0"
                />
                <div
                  ref={(el) => {
                    hazes.current[i] = el;
                  }}
                  className="bg-cream pointer-events-none absolute inset-0 opacity-0"
                />
              </Link>
            </div>
          ))}
        </div>

        {/* Teks di atas panggung. Kontainer tidak menangkap tetikus, supaya
            kartu depan tetap bisa diklik; anak interaktif menyalakannya lagi. */}
        <div className="pointer-events-none relative z-10 mx-auto grid h-full w-full max-w-[1400px] grid-cols-12 grid-rows-[auto_minmax(0,1fr)_auto] gap-x-10 px-14 pt-28 pb-10">
          <div className="pointer-events-auto col-span-5 row-start-1 self-start">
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
            data-value={`${pad(active + 1)}-${pad(n)}`}
            className="text-ink/15 col-span-7 col-start-6 row-start-1 flex items-center justify-end self-start text-[clamp(4.5rem,8.5vw,8.5rem)] leading-none font-light tracking-[-0.06em] tabular-nums"
          >
            <Odometer value={pad(active + 1)} />
            <span className="mx-[0.18em] inline-block h-[0.06em] w-[0.9em] bg-current" />
            <span>{pad(n)}</span>
          </p>

          {/* Kiri: daftar nama — tautan ke detail proyek. Daftar bergeser
              sehingga nama aktif selalu di tengah; tepi atas/bawah memudar. */}
          <nav
            aria-label={`${label}: projects`}
            className="pointer-events-auto relative col-span-3 row-start-2 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_18%,#000_82%,transparent)]"
          >
            <span
              aria-hidden="true"
              className="bg-ember absolute top-1/2 left-0 z-10 h-5 w-[3px] -translate-y-1/2 rounded-full shadow-[0_0_12px_rgba(255,90,31,0.6)]"
            />
            <ol ref={listRef} className="will-change-transform">
              {items.map((item, i) => (
                <li
                  key={item.slug}
                  ref={(el) => {
                    rows.current[i] = el;
                  }}
                >
                  <Link
                    href={`/projects/${item.slug}`}
                    aria-current={i === active ? "true" : undefined}
                    onFocus={onFocus(i)}
                    className={cn(
                      "focus-visible:outline-clay flex min-h-11 items-center rounded-lg py-1 pl-5 text-[15px] leading-tight transition-colors duration-300 focus-visible:outline-2",
                      i === active ? "text-ink font-semibold" : "text-ink",
                    )}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>

          {/* Bawah kiri: nama proyek aktif. Hiasan — namanya sudah dibaca di
              daftar. Berganti dengan blur dan pudar singkat; tinggi tetap dua
              baris supaya tidak menggeser apa pun. */}
          <div
            aria-hidden="true"
            className="col-span-8 row-start-3 flex h-[1.9em] items-end self-end text-[clamp(3rem,5vw,5.25rem)]"
          >
            <p
              key={current.slug}
              className="index-swap line-clamp-2 leading-[0.92] font-semibold tracking-[-0.05em] text-balance"
            >
              {current.title}
            </p>
          </div>

          {/* Kanan: meta proyek aktif. Hanya proyek aktif yang dirender, jadi
              hanya satu "View case" yang bisa difokus. Latar krem tipis supaya
              tetap terbaca di atas kartu yang lewat. */}
          {/* Wadah tidak diberi key: fokus pada "View case" tidak hilang saat
              proyek berganti; animasi ganti hanya di teks (Meta). */}
          <div className="bg-cream/75 pointer-events-auto col-span-3 col-start-10 row-span-2 row-start-2 self-end rounded-[1.25rem] p-4 backdrop-blur-md">
            <Meta item={current} />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Meta proyek aktif. Teks berganti dengan animasi (elemen ber-key per proyek);
 * baris tautan TIDAK ber-key, jadi "View case" yang sedang difokus tetap
 * terfokus saat proyek berganti — hanya `href`-nya yang berubah.
 */
function Meta({ item }: { item: IndexItem }) {
  let n = 0;
  const d = () => ({ animationDelay: `${120 + n++ * 70}ms` });
  return (
    <>
      <div key={item.slug}>
        <p
          className="index-meta border-ink/15 text-clay flex justify-between gap-4 border-b pb-3 font-mono text-[11px] tracking-[0.16em] uppercase"
          style={d()}
        >
          <span>{item.timeline ?? ""}</span>
          <span className="text-right">{item.category ?? "Project"}</span>
        </p>
        {item.role ? (
          <p
            className="index-meta text-ink mt-3 text-sm font-medium"
            style={d()}
          >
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
      </div>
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

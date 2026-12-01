"use client";

import type {
  CarouselItemGl,
  CarouselRenderer,
} from "@/components/site/CarouselCanvas";
import { Odometer } from "@/components/site/Odometer";
import {
  CARD_H,
  CARD_W,
  STRETCH,
  activeIndex,
  dragVelocity,
  pitch,
  releaseTarget,
  scrollForProgress,
  stageScale,
  uncurveX,
  wrapOffset,
} from "@/lib/carousel";
import { lerpFactor, plateau } from "@/lib/helix";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

// Renderer WebGL dimuat terpisah, hanya di peramban dan hanya bila dipakai.
const CarouselCanvas = dynamic(
  () =>
    import("@/components/site/CarouselCanvas").then((m) => m.CarouselCanvas),
  { ssr: false },
);

export interface StageItem extends CarouselItemGl {
  shortDesc: string;
  timeline?: string;
  role?: string;
}

/** Jarak gulir per proyek (svh). Seperempatnya jeda di depan. */
export const CAROUSEL_STEP_SVH = 50;
/** Faktor lerp visual per bingkai 60 fps. */
const SMOOTH = 0.12;
const pad = (n: number) => String(n).padStart(2, "0");
/** Media yang memakai carousel WebGL (sama dengan kelas CSS pemilihnya). */
const GL_QUERY =
  "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
/** Gerakan pointer di bawah ini dianggap klik, bukan seretan. */
const CLICK_SLOP = 6;

/**
 * Carousel "Selected work" (lg+, gerak tidak dikurangi), DIGERAKKAN GULIR.
 *
 * Kontainer setinggi `100svh + (n−1) × 50svh`; panel di dalamnya menempel
 * (`sticky top-0 h-svh`). Satu-satunya sumber kebenaran adalah POSISI GULIR
 * halaman:
 *
 *   gulir → kemajuan mentah r = −top kontainer / step   (0…n−1)
 *         → target  = plateau(r)    (jeda di sekitar tiap proyek)
 *         → visual  = lerp per rAF ke target (halus, seperti guliran halus)
 *         → kecepatan = Δvisual / detik → tekukan dan aberasi di shader.
 *
 * Semua masukan lain DITERJEMAHKAN ke posisi gulir, jadi pita dan halaman
 * tidak pernah berselisih:
 *   - Prev/Next, panah ← →, klik kartu samping → `scrollTo` (smooth) ke
 *     posisi proyek itu;
 *   - seretan → `scrollTo` (instant) per gerakan, lalu saat dilepas inersia
 *     memilih kartu tujuan dan halaman digulir (smooth) ke sana;
 *   - gulir horizontal trackpad → `scrollBy` vertikal yang setara.
 * Tidak ada yang dibajak: setelah proyek terakhir halaman lanjut turun.
 *
 * Pita DOM (sampul ProjectCover, datar) selalu ada di bawah kanvas: itu yang
 * tampil sebelum WebGL siap dan bila WebGL tidak tersedia atau hilang.
 */
export function WorkCarouselStage({
  items,
  covers,
  label,
  cta,
}: {
  items: StageItem[];
  covers: ReactNode[];
  label: string;
  cta?: { href: string; label: string };
}) {
  const n = items.length;
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [wantGl, setWantGl] = useState(false);
  const [glState, setGlState] = useState<"off" | "ready" | "failed">("off");

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const domCards = useRef<(HTMLDivElement | null)[]>([]);
  const renderer = useRef<CarouselRenderer | null>(null);
  const st = useRef({
    visual: 0,
    target: 0,
    vel: 0,
    raf: 0,
    last: 0,
    shown: 0,
    dragging: false,
    startX: 0,
    startP: 0,
    moved: 0,
    samples: [] as { pos: number; t: number }[],
  });

  /** Geometri kontainer: puncak (px dokumen) dan jarak gulir per proyek. */
  const geom = useCallback(() => {
    const box = containerRef.current;
    if (!box) return { top: 0, step: 0 };
    const top = box.getBoundingClientRect().top + window.scrollY;
    const step =
      n > 1
        ? Math.max(0, (box.offsetHeight - window.innerHeight) / (n - 1))
        : 0;
    return { top, step };
  }, [n]);

  /** Skala dan jarak kartu untuk ukuran panggung sekarang. */
  const stageMetrics = useCallback(() => {
    const stage = stageRef.current;
    const w = stage?.clientWidth || 1440;
    const h = stage?.clientHeight || CARD_H * 1.36;
    const s = stageScale(w, h);
    return { w, h, s, pitch: pitch(s) };
  }, []);

  /** Gambar satu bingkai: WebGL bila siap, selain itu pita DOM. */
  const paint = useCallback(() => {
    const S = st.current;
    if (renderer.current) renderer.current.draw(S.visual, S.vel);
    else {
      const { pitch: step } = stageMetrics();
      for (let i = 0; i < n; i++) {
        const el = domCards.current[i];
        if (!el) continue;
        const d = wrapOffset(i, S.visual, n);
        el.style.transform = `translate3d(${(d * step).toFixed(1)}px, 0, 0)`;
        el.style.visibility = Math.abs(d) > 2.5 ? "hidden" : "visible";
      }
    }
    const a = activeIndex(S.visual, n);
    if (a !== S.shown) {
      S.shown = a;
      setActive(a);
    }
  }, [n, stageMetrics]);

  // Loop rAF di ref (diperbarui tiap render) supaya bisa menjadwalkan dirinya.
  const frameRef = useRef<(now: number) => void>(() => {});
  useEffect(() => {
    frameRef.current = (now: number) => {
      const S = st.current;
      S.raf = 0;
      const dt = S.last ? Math.min(64, now - S.last) : 1000 / 60;
      S.last = now;
      const before = S.visual;
      if (S.dragging) S.visual = S.target;
      else S.visual += (S.target - S.visual) * lerpFactor(SMOOTH, dt);
      if (Math.abs(S.target - S.visual) < 0.0005) S.visual = S.target;
      // Kecepatan (kartu/detik), dihaluskan supaya tekukan tidak berkedip.
      const inst = ((S.visual - before) / dt) * 1000;
      S.vel += (inst - S.vel) * 0.25;
      if (Math.abs(S.vel) < 0.01 && S.visual === S.target) S.vel = 0;
      paint();
      if (S.visual !== S.target || S.vel !== 0 || S.dragging) {
        S.raf = requestAnimationFrame((t) => frameRef.current(t));
      } else {
        S.last = 0;
      }
    };
  });
  const kick = useCallback(() => {
    const S = st.current;
    if (!S.raf && !document.hidden) {
      S.raf = requestAnimationFrame((t) => frameRef.current(t));
    }
  }, []);

  /** Baca posisi gulir → target. Dipanggil oleh pendengar `scroll`. */
  const readScroll = useCallback(() => {
    const S = st.current;
    if (S.dragging) return;
    const box = containerRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    // Jauh dari layar: tidak ada yang perlu digambar.
    if (rect.bottom < -window.innerHeight || rect.top > window.innerHeight * 2)
      return;
    const { step } = geom();
    if (step <= 0) return;
    const raw = Math.min(n - 1, Math.max(0, -rect.top / step));
    S.target = plateau(raw);
    kick();
  }, [geom, kick, n]);

  /** Gulir halaman ke proyek `i` (dibatasi 0…n−1). */
  const scrollToProject = useCallback(
    (i: number, behavior: ScrollBehavior = "smooth") => {
      const { top, step } = geom();
      const k = Math.min(n - 1, Math.max(0, i));
      window.scrollTo({ top: top + scrollForProgress(k, step), behavior });
    },
    [geom, n],
  );
  const step = useCallback(
    (dir: 1 | -1) => scrollToProject(Math.round(st.current.target) + dir),
    [scrollToProject],
  );

  // Hanya muat WebGL bila tampilan ini memang dipakai (lg+, gerak penuh).
  useEffect(() => {
    const mql = window.matchMedia?.(GL_QUERY);
    if (!mql) return;
    const sync = () => setWantGl(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  // Gulir dan ukuran layar → target. Mulai di posisi gulir sekarang (mis.
  // kembali dengan tombol Back ke tengah carousel) tanpa berputar dari awal.
  useEffect(() => {
    const S = st.current;
    readScroll();
    S.visual = S.target;
    paint();
    const onVis = () => {
      if (!document.hidden) kick();
    };
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("resize", readScroll);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("scroll", readScroll);
      window.removeEventListener("resize", readScroll);
      document.removeEventListener("visibilitychange", onVis);
      if (S.raf) cancelAnimationFrame(S.raf);
      S.raf = 0;
    };
  }, [readScroll, paint, kick]);

  // Gulir horizontal trackpad → gulir vertikal setara (satu kartu = satu
  // langkah gulir). Gulir vertikal tidak disentuh.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 1)
        return;
      e.preventDefault();
      const { step: px } = geom();
      const { pitch: cardPx } = stageMetrics();
      window.scrollBy({ top: (e.deltaX / cardPx) * px, behavior: "instant" });
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [geom, stageMetrics]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const S = st.current;
    S.dragging = true;
    S.startX = e.clientX;
    S.startP = S.visual;
    S.target = S.visual;
    S.moved = 0;
    S.samples = [{ pos: S.visual, t: performance.now() }];
    e.currentTarget.setPointerCapture?.(e.pointerId);
    kick();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const S = st.current;
    if (!S.dragging) return;
    const dx = e.clientX - S.startX;
    S.moved = Math.max(S.moved, Math.abs(dx));
    if (S.moved < CLICK_SLOP) return;
    const p = Math.min(
      n - 1,
      Math.max(0, S.startP - dx / stageMetrics().pitch),
    );
    S.target = p;
    S.samples.push({ pos: p, t: performance.now() });
    if (S.samples.length > 12) S.samples.shift();
    // Halaman mengikuti seretan: posisi gulir tetap sumber kebenaran.
    const { top, step: px } = geom();
    window.scrollTo({
      top: top + scrollForProgress(p, px),
      behavior: "instant",
    });
    kick();
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const S = st.current;
    if (!S.dragging) return;
    S.dragging = false;
    if (S.moved < CLICK_SLOP) {
      // Klik: kartu mana? Balik lengkungan layar ke koordinat pita.
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const half = rect.width / 2;
      const x = uncurveX(e.clientX - rect.left - half, half, STRETCH);
      const d = Math.round(x / stageMetrics().pitch);
      const here = activeIndex(S.visual, n);
      if (d === 0) router.push(`/projects/${items[here].slug}`);
      else scrollToProject(Math.round(S.visual) + d);
      return;
    }
    // Inersia memilih kartu tujuan; sampai ke sana lewat gulir halaman.
    const v = dragVelocity(S.samples, performance.now());
    scrollToProject(releaseTarget(S.visual, v));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      router.push(`/projects/${items[active].slug}`);
    }
  };

  const onRenderer = useCallback(
    (r: CarouselRenderer) => {
      renderer.current = r;
      setGlState("ready");
      paint();
    },
    [paint],
  );
  const onGlFail = useCallback(() => {
    renderer.current = null;
    setGlState("failed");
    paint();
  }, [paint]);

  const current = items[active] ?? items[0];
  const glOn = glState === "ready";
  const navBtn =
    "border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay flex size-12 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-35";

  return (
    <div
      ref={containerRef}
      data-testid="carousel-container"
      className="relative"
      style={{
        height: `calc(100svh + ${Math.max(0, n - 1)} * ${CAROUSEL_STEP_SVH}svh)`,
      }}
    >
      {/* Panel menempel: semua isi muat satu layar di bawah pil navigasi. */}
      <div className="sticky top-0 flex h-svh flex-col pt-[5.75rem] pb-6">
        <div className="mx-auto flex w-full max-w-[1600px] shrink-0 items-end justify-between gap-8 px-14">
          <div className="flex items-baseline gap-6">
            <h2 className="text-[clamp(1.75rem,2.6vw,2.75rem)] leading-none font-semibold tracking-[-0.045em]">
              {label}
            </h2>
            {cta ? (
              <Link
                href={cta.href}
                className="text-clay hover:text-ink group focus-visible:outline-clay inline-flex min-h-11 items-center gap-2 rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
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
            data-testid="carousel-counter"
            data-value={`${pad(active + 1)}-${pad(n)}`}
            className="text-ink flex items-center text-[clamp(1.75rem,2.6vw,2.75rem)] leading-none font-light tracking-[-0.05em] tabular-nums"
          >
            <Odometer value={pad(active + 1)} />
            <span className="mx-[0.25em] inline-block h-[0.06em] w-[0.7em] bg-current" />
            <span>{pad(n)}</span>
          </p>
        </div>

        {/* Judul besar: berganti per huruf di dalam topeng. Hiasan — nama
            proyek diumumkan lewat aria-live dan ada di daftar tautan. */}
        <BigTitle title={current.title} />

        {/* Panggung: mengisi sisa tinggi. Bisa difokus; panah kiri/kanan
            berpindah proyek. */}
        <div
          ref={stageRef}
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={`${label}. Use the left and right arrow keys to browse projects, Enter to open one.`}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          data-gl={glState}
          className="focus-visible:outline-clay relative min-h-0 flex-1 cursor-grab touch-pan-y select-none focus-visible:outline-2 focus-visible:-outline-offset-2 active:cursor-grabbing"
        >
          <StageSize stageRef={stageRef} />
          {/* Pita DOM: sebelum WebGL siap dan bila WebGL tidak ada. */}
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-0 overflow-hidden transition-opacity duration-500",
              glOn ? "invisible opacity-0" : "opacity-100",
            )}
          >
            {items.map((item, i) => (
              <div
                key={item.slug}
                ref={(el) => {
                  domCards.current[i] = el;
                }}
                className="absolute top-1/2 left-1/2 overflow-hidden rounded-[1.5rem] shadow-[0_30px_60px_-36px_rgba(80,30,5,0.45)]"
                style={{
                  width: `calc(${CARD_W}px * var(--stage-s, 1))`,
                  height: `calc(${CARD_H}px * var(--stage-s, 1))`,
                  marginLeft: `calc(${-CARD_W / 2}px * var(--stage-s, 1))`,
                  marginTop: `calc(${-CARD_H / 2}px * var(--stage-s, 1))`,
                }}
              >
                {covers[i]}
              </div>
            ))}
          </div>
          {wantGl && glState !== "failed" ? (
            <CarouselCanvas
              items={items}
              onReady={onRenderer}
              onFail={onGlFail}
            />
          ) : null}
        </div>

        <div className="mx-auto mt-3 grid w-full max-w-[1600px] shrink-0 grid-cols-12 items-end gap-10 px-14">
          {/* Kiri bawah: kategori, deskripsi, tautan. */}
          <div key={current.slug} className="col-span-6">
            <p className="index-swap text-clay font-mono text-[11px] tracking-[0.18em] uppercase">
              {current.category ?? "Project"}
            </p>
            <p
              className="index-swap text-ink mt-2 line-clamp-2 text-[clamp(1rem,1.25vw,1.25rem)] leading-snug tracking-[-0.01em]"
              style={{ animationDelay: "70ms" }}
            >
              {current.shortDesc}
            </p>
            <Link
              href={`/projects/${current.slug}`}
              className="index-swap bg-ink text-cream hover:bg-rust group focus-visible:outline-clay mt-3 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ animationDelay: "140ms" }}
            >
              View case
              <span className="sr-only">: {current.title}</span>
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform duration-300 group-hover:rotate-45"
              />
            </Link>
          </div>

          {/* Kanan bawah: hanya data nyata dari proyek. */}
          <dl
            key={`${current.slug}-facts`}
            className="col-span-4 grid grid-cols-2 gap-6"
          >
            {current.timeline ? (
              <div className="index-swap">
                <dt className="text-stone font-mono text-[11px] tracking-[0.16em] uppercase">
                  Timeline
                </dt>
                <dd className="mt-1.5 text-[clamp(1.1rem,1.5vw,1.5rem)] leading-tight font-semibold tracking-[-0.03em]">
                  {current.timeline}
                </dd>
              </div>
            ) : null}
            {current.role ? (
              <div className="index-swap" style={{ animationDelay: "70ms" }}>
                <dt className="text-stone font-mono text-[11px] tracking-[0.16em] uppercase">
                  Role
                </dt>
                <dd className="mt-1.5 text-[clamp(0.95rem,1.15vw,1.15rem)] leading-snug font-medium">
                  {current.role}
                </dd>
              </div>
            ) : null}
          </dl>

          {/* Prev/Next: menggulir halaman ke proyek sebelum/sesudahnya. */}
          <div className="col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={active === 0}
              aria-label="Previous project"
              className={navBtn}
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              disabled={active === n - 1}
              aria-label="Next project"
              className={navBtn}
            >
              <ArrowRight aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>

        {/* Daftar proyek: tautan sungguhan, juga penanda posisi. */}
        <nav
          aria-label={`${label}: projects`}
          className="mx-auto mt-3 w-full max-w-[1600px] shrink-0 px-14"
        >
          <ol className="border-ink/10 flex flex-wrap gap-x-6 border-t pt-1">
            {items.map((item, i) => (
              <li key={item.slug}>
                <Link
                  href={`/projects/${item.slug}`}
                  aria-current={i === active ? "true" : undefined}
                  className={cn(
                    "focus-visible:outline-clay flex min-h-11 items-center gap-2 rounded-lg text-[13px] transition-colors focus-visible:outline-2",
                    i === active
                      ? "text-ink font-semibold"
                      : "text-ink/45 hover:text-ink",
                  )}
                >
                  <span className="font-mono text-[11px] tabular-nums">
                    {pad(i + 1)}
                  </span>
                  {item.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <p aria-live="polite" className="sr-only">
          {`Project ${active + 1} of ${n}: ${current.title}`}
        </p>
      </div>
    </div>
  );
}

/** Tulis skala panggung ke CSS var (`--stage-s`) untuk ukuran pita DOM. */
function StageSize({
  stageRef,
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const sync = () => {
      const s = stageScale(
        stage.clientWidth || 1440,
        stage.clientHeight || 476,
      );
      stage.style.setProperty("--stage-s", String(s));
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(sync);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [stageRef]);
  return null;
}

/**
 * Judul besar per huruf: huruf lama naik keluar topeng, huruf baru naik
 * masuk, bertahap. Ukuran huruf menyesuaikan panjang judul supaya satu
 * baris.
 */
function BigTitle({ title }: { title: string }) {
  const [prev, setPrev] = useState<string | null>(null);
  const [cur, setCur] = useState(title);
  if (title !== cur) {
    setPrev(cur);
    setCur(title);
  }
  useEffect(() => {
    if (prev === null) return;
    const t = window.setTimeout(() => setPrev(null), 700);
    return () => window.clearTimeout(t);
  }, [prev]);

  const size = (t: string) =>
    `min(8vw, ${(160 / Math.max(8, t.length)).toFixed(2)}vw, 9svh, 8.5rem)`;
  const chars = (t: string, cls: string) =>
    Array.from(t).map((ch, i) => (
      <span
        key={i}
        className="inline-block overflow-hidden pb-[0.12em] align-bottom"
      >
        <span
          className={cn("inline-block", cls)}
          style={{
            animationDelay: `${(cls === "char-in" ? 140 : 0) + Math.min(i, 30) * 18}ms`,
          }}
        >
          {ch === " " ? " " : ch}
        </span>
      </span>
    ));

  return (
    <div
      aria-hidden="true"
      data-testid="carousel-title"
      className="relative z-10 mx-auto grid w-full max-w-[1600px] shrink-0 place-items-center px-14 text-center"
    >
      {prev !== null ? (
        <p
          key={`out-${prev}`}
          className="pointer-events-none col-start-1 row-start-1 leading-[0.95] font-semibold tracking-[-0.055em] whitespace-nowrap"
          style={{ fontSize: size(prev) }}
        >
          {chars(prev, "char-out")}
        </p>
      ) : null}
      <p
        key={`in-${cur}`}
        className="col-start-1 row-start-1 leading-[0.95] font-semibold tracking-[-0.055em] whitespace-nowrap"
        style={{ fontSize: size(cur) }}
      >
        {chars(cur, prev !== null ? "char-in" : "")}
      </p>
    </div>
  );
}

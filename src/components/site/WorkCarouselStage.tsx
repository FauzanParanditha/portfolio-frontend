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
  layoutScale,
  pitch,
  releaseTarget,
  settled,
  springStep,
  uncurveX,
  wrapOffset,
} from "@/lib/carousel";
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

const pad = (n: number) => String(n).padStart(2, "0");
/** Media yang memakai carousel WebGL (sama dengan kelas CSS pemilihnya). */
const GL_QUERY =
  "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
/** Gerakan pointer di bawah ini dianggap klik, bukan seretan. */
const CLICK_SLOP = 6;

/**
 * Carousel "Selected work" (lg+, gerak tidak dikurangi). Pemilik fisika dan
 * interaksi; gambar kartunya oleh CarouselCanvas (WebGL) bila tersedia.
 *
 * - Seret (pointer: tetikus dan sentuh) → inersia → menempel ke kartu terdekat
 *   (pegas teredam kritis, src/lib/carousel.ts).
 * - Panah ← → saat panggung difokus, tombol Prev/Next, gulir HORIZONTAL
 *   trackpad. Gulir vertikal tidak disentuh: halaman tetap turun.
 * - Klik kartu tengah membuka detailnya; klik kartu samping memutarnya ke
 *   tengah.
 *
 * Pita DOM (sampul ProjectCover, datar) selalu ada di bawah kanvas: itu yang
 * tampil sebelum WebGL siap, bila WebGL tidak tersedia, atau bila konteksnya
 * hilang. Loop rAF hanya berjalan selama panggung terlihat, tab aktif, dan
 * pita masih bergerak.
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

  const stageRef = useRef<HTMLDivElement>(null);
  const domCards = useRef<(HTMLDivElement | null)[]>([]);
  const renderer = useRef<CarouselRenderer | null>(null);
  const phys = useRef({
    pos: 0,
    vel: 0,
    target: 0,
    dragging: false,
    wheeling: false,
    startX: 0,
    startPos: 0,
    moved: 0,
    samples: [] as { pos: number; t: number }[],
  });
  const loop = useRef({ raf: 0, last: 0, visible: false });
  const shown = useRef(0);

  /** Gambar satu bingkai: WebGL bila siap, selain itu pita DOM. */
  const render = useCallback(() => {
    const p = phys.current;
    const visVel = p.dragging
      ? dragVelocity(p.samples, performance.now())
      : p.vel;
    if (renderer.current) renderer.current.draw(p.pos, visVel);
    const stage = stageRef.current;
    if (stage && !renderer.current) {
      const step = pitch(layoutScale(stage.clientWidth));
      for (let i = 0; i < n; i++) {
        const el = domCards.current[i];
        if (!el) continue;
        const d = wrapOffset(i, p.pos, n);
        el.style.transform = `translate3d(${(d * step).toFixed(1)}px, 0, 0)`;
        el.style.visibility = Math.abs(d) > 2.5 ? "hidden" : "visible";
      }
    }
    const a = activeIndex(p.pos, n);
    if (a !== shown.current) {
      shown.current = a;
      setActive(a);
    }
  }, [n]);

  // Satu bingkai loop. Disimpan di ref (diperbarui tiap render) supaya bisa
  // menjadwalkan dirinya sendiri tanpa useCallback yang merujuk dirinya.
  const frameRef = useRef<(now: number) => void>(() => {});
  useEffect(() => {
    frameRef.current = (now: number) => {
      const L = loop.current;
      const p = phys.current;
      L.raf = 0;
      const dt = Math.min(0.05, L.last ? (now - L.last) / 1000 : 1 / 60);
      L.last = now;
      if (!p.dragging && !p.wheeling) {
        const next = springStep(p.pos, p.vel, p.target, dt);
        p.pos = next.pos;
        p.vel = next.vel;
        if (settled(p.pos, p.vel, p.target)) {
          p.pos = p.target;
          p.vel = 0;
        }
      }
      render();
      const moving =
        p.dragging || p.wheeling || p.pos !== p.target || p.vel !== 0;
      if (moving && L.visible && !document.hidden) {
        L.raf = requestAnimationFrame((t) => frameRef.current(t));
      } else {
        L.last = 0;
      }
    };
  });

  const kick = useCallback(() => {
    const L = loop.current;
    // Interaksi selalu datang dari panggung yang terlihat, tetapi catatan
    // IntersectionObserver bisa tertinggal (mis. setelah lompatan gulir
    // terprogram). Periksa ulang langsung — satu baca layout per interaksi.
    if (!L.visible && stageRef.current) {
      const r = stageRef.current.getBoundingClientRect();
      L.visible = r.bottom > 0 && r.top < window.innerHeight && r.height > 0;
    }
    if (!L.raf && L.visible && !document.hidden) {
      L.raf = requestAnimationFrame((t) => frameRef.current(t));
    }
  }, []);

  const goTo = useCallback(
    (target: number) => {
      phys.current.target = target;
      kick();
    },
    [kick],
  );
  const step = useCallback(
    (dir: 1 | -1) => goTo(Math.round(phys.current.target) + dir),
    [goTo],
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

  // Terlihat? (IntersectionObserver) dan tab aktif?
  useEffect(() => {
    const stage = stageRef.current;
    const L = loop.current;
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([e]) => {
            L.visible = e.isIntersecting;
            if (L.visible) {
              render();
              kick();
            }
          });
    if (io && stage) io.observe(stage);
    else L.visible = true;
    const onVis = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener("visibilitychange", onVis);
    render();
    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      if (L.raf) cancelAnimationFrame(L.raf);
      L.raf = 0;
    };
  }, [kick, render]);

  // Gulir horizontal trackpad menggeser pita; vertikal dibiarkan ke halaman.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 1)
        return;
      e.preventDefault();
      const p = phys.current;
      p.wheeling = true;
      p.pos += e.deltaX / pitch(layoutScale(stage.clientWidth));
      p.vel = 0;
      p.target = p.pos;
      kick();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        p.wheeling = false;
        p.target = Math.round(p.pos);
        kick();
      }, 140);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", onWheel);
      window.clearTimeout(timer);
    };
  }, [kick]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const p = phys.current;
    p.dragging = true;
    p.startX = e.clientX;
    p.startPos = p.pos;
    p.moved = 0;
    p.samples = [{ pos: p.pos, t: performance.now() }];
    e.currentTarget.setPointerCapture?.(e.pointerId);
    kick();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = phys.current;
    if (!p.dragging) return;
    const stage = stageRef.current;
    if (!stage) return;
    const dx = e.clientX - p.startX;
    p.moved = Math.max(p.moved, Math.abs(dx));
    p.pos = p.startPos - dx / pitch(layoutScale(stage.clientWidth));
    const now = performance.now();
    p.samples.push({ pos: p.pos, t: now });
    if (p.samples.length > 12) p.samples.shift();
    kick();
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = phys.current;
    if (!p.dragging) return;
    p.dragging = false;
    const stage = stageRef.current;
    if (p.moved < CLICK_SLOP && stage) {
      // Klik: kartu mana? Balik lengkungan layar ke koordinat pita.
      const rect = stage.getBoundingClientRect();
      const half = rect.width / 2;
      const x = uncurveX(e.clientX - rect.left - half, half, STRETCH);
      const d = Math.round(x / pitch(layoutScale(rect.width)));
      if (d === 0) {
        router.push(`/projects/${items[activeIndex(p.pos, n)].slug}`);
      } else {
        goTo(Math.round(p.pos) + d);
      }
      return;
    }
    const v = dragVelocity(p.samples, performance.now());
    p.vel = v;
    p.target = releaseTarget(p.pos, v);
    kick();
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
      render();
    },
    [render],
  );
  const onGlFail = useCallback(() => {
    renderer.current = null;
    setGlState("failed");
    render();
  }, [render]);

  const current = items[active] ?? items[0];
  const glOn = glState === "ready";

  return (
    <div className="w-full pt-20 pb-24">
      <div className="mx-auto flex w-full max-w-[1600px] items-start justify-between gap-8 px-14">
        <div>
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
          data-testid="carousel-counter"
          data-value={`${pad(active + 1)}-${pad(n)}`}
          className="text-ink flex items-center text-[clamp(2.25rem,3.4vw,3.5rem)] leading-none font-light tracking-[-0.05em] tabular-nums"
        >
          <Odometer value={pad(active + 1)} />
          <span className="mx-[0.25em] inline-block h-[0.06em] w-[0.7em] bg-current" />
          <span>{pad(n)}</span>
        </p>
      </div>

      {/* Judul besar: berganti per huruf di dalam topeng. Hiasan — nama
          proyek diumumkan lewat aria-live dan ada di daftar tautan. */}
      <BigTitle title={current.title} />

      {/* Panggung. Bisa difokus; panah kiri/kanan berpindah proyek. */}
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
        className="focus-visible:outline-clay relative -mt-[1.2vw] cursor-grab touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-offset-4 active:cursor-grabbing"
        style={{ height: `calc(${CARD_H * 1.36}px * var(--stage-s, 1))` }}
      >
        <StageSize stageRef={stageRef} />
        {/* Pita DOM: sebelum WebGL siap dan bila WebGL tidak ada. */}
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 transition-opacity duration-500",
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

      <div className="mx-auto mt-2 grid w-full max-w-[1600px] grid-cols-12 items-start gap-10 px-14">
        {/* Kiri bawah: kategori, deskripsi, tautan. */}
        <div key={current.slug} className="col-span-5">
          <p className="index-swap text-clay font-mono text-[11px] tracking-[0.18em] uppercase">
            {current.category ?? "Project"}
          </p>
          <p
            className="index-swap text-ink mt-3 line-clamp-3 text-[clamp(1.1rem,1.4vw,1.4rem)] leading-snug tracking-[-0.01em]"
            style={{ animationDelay: "70ms" }}
          >
            {current.shortDesc}
          </p>
          <Link
            href={`/projects/${current.slug}`}
            className="index-swap bg-ink text-cream hover:bg-rust group focus-visible:outline-clay mt-6 inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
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

        {/* Tengah: tombol Prev/Next. */}
        <div className="col-span-2 flex justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous project"
            className="border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay flex size-12 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next project"
            className="border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay flex size-12 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowRight aria-hidden="true" className="size-5" />
          </button>
        </div>

        {/* Kanan bawah: hanya data nyata dari proyek. */}
        <dl
          key={`${current.slug}-facts`}
          className="col-span-5 grid grid-cols-2 gap-6"
        >
          {current.timeline ? (
            <div className="index-swap">
              <dt className="text-stone font-mono text-[11px] tracking-[0.16em] uppercase">
                Timeline
              </dt>
              <dd className="mt-2 text-[clamp(1.25rem,1.8vw,1.75rem)] leading-tight font-semibold tracking-[-0.03em]">
                {current.timeline}
              </dd>
            </div>
          ) : null}
          {current.role ? (
            <div className="index-swap" style={{ animationDelay: "70ms" }}>
              <dt className="text-stone font-mono text-[11px] tracking-[0.16em] uppercase">
                Role
              </dt>
              <dd className="mt-2 text-[clamp(1.05rem,1.3vw,1.25rem)] leading-snug font-medium">
                {current.role}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      {/* Daftar proyek: tautan sungguhan, juga penanda posisi. */}
      <nav
        aria-label={`${label}: projects`}
        className="mx-auto mt-10 w-full max-w-[1600px] px-14"
      >
        <ol className="border-ink/10 flex flex-wrap gap-x-6 gap-y-2 border-t pt-5">
          {items.map((item, i) => (
            <li key={item.slug}>
              <Link
                href={`/projects/${item.slug}`}
                aria-current={i === active ? "true" : undefined}
                className={cn(
                  "focus-visible:outline-clay flex min-h-11 items-center gap-2 rounded-lg text-sm transition-colors focus-visible:outline-2",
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
  );
}

/** Tulis lebar panggung ke CSS var (`--stage-w`, `--stage-s`) untuk ukuran DOM. */
function StageSize({
  stageRef,
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const sync = () => {
      const w = stage.clientWidth || 1440;
      stage.style.setProperty("--stage-w", String(w));
      stage.style.setProperty("--stage-s", String(layoutScale(w)));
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
    `min(8.5vw, ${(165 / Math.max(8, t.length)).toFixed(2)}vw, 9.5rem)`;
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
      className="relative z-10 mx-auto mt-2 grid w-full max-w-[1600px] place-items-center px-14 text-center"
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

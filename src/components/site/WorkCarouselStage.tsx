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
  clickedIndex,
  dragVelocity,
  introOffset,
  nearestWrap,
  pitch,
  releaseTarget,
  scrollForProgress,
  stageScale,
  uncurveX,
  wrapOffset,
} from "@/lib/carousel";
import { lerpFactor, MOTION_QUERY, plateau } from "@/lib/scrollMotion";
import { useMotionPanel } from "@/hooks/use-motion-panel";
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
/** Gerakan pointer di bawah ini dianggap klik, bukan seretan. */
const CLICK_SLOP = 8;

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
  // Panel ini (dan WebGL-nya) hanya dipakai di lg+ dengan gerak penuh; di
  // luar itu panelnya tersembunyi, jadi tidak ada pendengar atau loop.
  const motion = useMotionPanel();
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
    startY: 0,
    startP: 0,
    /** Gerak terbesar sejak pointerdown (px), horizontal dan vertikal. */
    moved: 0,
    movedY: 0,
    samples: [] as { pos: number; t: number }[],
    /** Intro: waktu mulai (0 = tidak berjalan), sudah diputar, offset kini. */
    introStart: 0,
    introPlayed: false,
    offset: 0,
    /** Posisi yang terakhir DIGAMBAR (visual + offset intro). */
    drawn: 0,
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
    // Yang digambar = posisi gulir (visual) + offset intro. Judul, penghitung,
    // dan aria-live tetap mengikuti `visual`, jadi tidak berkedip melewati
    // semua proyek selama intro berputar.
    const pos = S.visual + S.offset;
    S.drawn = pos;
    if (renderer.current) renderer.current.draw(pos, S.vel);
    else {
      const { pitch: step } = stageMetrics();
      for (let i = 0; i < n; i++) {
        const el = domCards.current[i];
        if (!el) continue;
        const d = wrapOffset(i, pos, n);
        el.style.transform = `translate3d(${(d * step).toFixed(1)}px, 0, 0)`;
        // Pita lurus (n kecil) maupun melingkar: kartu jauh disembunyikan.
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
      const before = S.drawn;
      if (S.dragging) S.visual = S.target;
      else S.visual += (S.target - S.visual) * lerpFactor(SMOOTH, dt);
      if (Math.abs(S.target - S.visual) < 0.0005) S.visual = S.target;
      if (S.introStart) {
        S.offset = introOffset(now - S.introStart, n);
        if (S.offset === 0) S.introStart = 0;
      }
      // Kecepatan (kartu/detik) dari posisi yang DIGAMBAR — termasuk putaran
      // intro, jadi tekukan dan aberasi memuncak saat pita berputar cepat.
      // Dihaluskan supaya tekukan tidak berkedip.
      const inst = ((S.visual + S.offset - before) / dt) * 1000;
      S.vel += (inst - S.vel) * 0.25;
      if (Math.abs(S.vel) < 0.01 && S.visual === S.target && !S.introStart)
        S.vel = 0;
      paint();
      if (S.visual !== S.target || S.vel !== 0 || S.dragging || S.introStart) {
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

  /**
   * Hentikan intro tanpa lompatan: posisi yang sedang tampak diteruskan
   * sebagai `visual` (salinan terdekat dari target di pita melingkar), lalu
   * lerp biasa membawanya ke target.
   */
  const cancelIntro = useCallback(() => {
    const S = st.current;
    if (!S.introStart) return;
    S.visual = nearestWrap(S.visual + S.offset, S.target, n);
    S.offset = 0;
    S.introStart = 0;
  }, [n]);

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
    // Pengunjung sudah menggulir ke proyek lain: intro tidak lagi relevan.
    if (S.introStart && S.target > 0.3) cancelIntro();
    kick();
  }, [geom, kick, n, cancelIntro]);

  /** Gulir halaman ke proyek `i` (dibatasi 0…n−1). */
  const scrollToProject = useCallback(
    (i: number, behavior: ScrollBehavior = "smooth") => {
      cancelIntro();
      const { top, step } = geom();
      const k = Math.min(n - 1, Math.max(0, i));
      window.scrollTo({ top: top + scrollForProgress(k, step), behavior });
    },
    [geom, n, cancelIntro],
  );
  const step = useCallback(
    (dir: 1 | -1) => scrollToProject(Math.round(st.current.target) + dir),
    [scrollToProject],
  );

  // Gulir dan ukuran layar → target. Mulai di posisi gulir sekarang (mis.
  // kembali dengan tombol Back ke tengah carousel) tanpa berputar dari awal.
  useEffect(() => {
    if (!motion) return;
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
      S.dragging = false;
    };
  }, [motion, readScroll, paint, kick]);

  // Intro: saat panggung pertama kali masuk layar dalam keadaan di proyek 1,
  // pita berputar cepat ke kanan satu putaran lalu mendarat di proyek 1.
  // Sekali per muat halaman; hanya di tampilan carousel (lg+, gerak penuh).
  useEffect(() => {
    const stage = stageRef.current;
    if (!motion || !stage || typeof IntersectionObserver === "undefined")
      return;
    const io = new IntersectionObserver(
      (entries) => {
        const S = st.current;
        if (S.introPlayed) return;
        if (!entries.some((e) => e.isIntersecting)) return;
        if (S.target > 0.05 || S.dragging) {
          // Masuk di tengah carousel (mis. tombol Back): tanpa intro.
          S.introPlayed = true;
          io.disconnect();
          return;
        }
        S.introPlayed = true;
        S.introStart = performance.now();
        S.offset = introOffset(0, n);
        io.disconnect();
        kick();
      },
      { threshold: 0.35 },
    );
    io.observe(stage);
    return () => io.disconnect();
  }, [motion, kick, n]);

  // Gulir horizontal trackpad → gulir vertikal setara (satu kartu = satu
  // langkah gulir). Gulir vertikal tidak disentuh.
  useEffect(() => {
    const stage = stageRef.current;
    if (!motion || !stage) return;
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
  }, [motion, geom, stageMetrics]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    cancelIntro();
    const S = st.current;
    S.dragging = true;
    S.startX = e.clientX;
    S.startY = e.clientY;
    S.startP = S.visual;
    S.target = S.visual;
    S.moved = 0;
    S.movedY = 0;
    S.samples = [{ pos: S.visual, t: performance.now() }];
    e.currentTarget.setPointerCapture?.(e.pointerId);
    kick();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const S = st.current;
    if (!S.dragging) return;
    const dx = e.clientX - S.startX;
    S.moved = Math.max(S.moved, Math.abs(dx));
    S.movedY = Math.max(S.movedY, Math.abs(e.clientY - S.startY));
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
    S.moved = Math.max(S.moved, Math.abs(e.clientX - S.startX));
    S.movedY = Math.max(S.movedY, Math.abs(e.clientY - S.startY));
    // Klik hanya bila pointer nyaris tidak bergerak ke ARAH MANA PUN: jari
    // yang menggulir halaman ke bawah bukan klik.
    if (S.moved < CLICK_SLOP && S.movedY < CLICK_SLOP) {
      // Kartu mana? Balik lengkungan layar ke koordinat pita.
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const half = rect.width / 2;
      const x = uncurveX(e.clientX - rect.left - half, half, STRETCH);
      const d = Math.round(x / stageMetrics().pitch);
      const idx = clickedIndex(S.visual, d, n);
      if (idx === null) return;
      if (d === 0) router.push(`/projects/${items[idx].slug}`);
      else scrollToProject(idx);
      return;
    }
    if (S.moved < CLICK_SLOP) return; // gerak tegak: biarkan gulir halaman
    // Inersia memilih kartu tujuan; sampai ke sana lewat gulir halaman.
    const v = dragVelocity(S.samples, performance.now());
    scrollToProject(releaseTarget(S.visual, v));
  };
  /**
   * Seretan dibatalkan peramban (mis. jari yang menggulir tegak di layar
   * sentuh dengan `touch-pan-y`) atau pointer capture lepas: BUKAN klik. Bila
   * pita sempat diseret, menempel ke kartu terdekat; selain itu tidak ada apa
   * pun.
   */
  const onPointerCancel = () => {
    const S = st.current;
    if (!S.dragging) return;
    S.dragging = false;
    S.samples = [];
    if (S.moved >= CLICK_SLOP) scrollToProject(Math.round(S.visual));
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
  // Kanvas dilepas (mis. layar mengecil di bawah lg): renderer lama tidak
  // boleh dipakai lagi, dan pita DOM kembali terlihat.
  const onGlDispose = useCallback(() => {
    renderer.current = null;
    setGlState((g) => (g === "failed" ? g : "off"));
  }, []);

  const current = items[active] ?? items[0];
  const glOn = glState === "ready";
  const navBtn =
    "border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay flex size-12 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent aria-disabled:hover:text-current";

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
        <BigTitle title={current.title} index={active} />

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
          onPointerCancel={onPointerCancel}
          onLostPointerCapture={onPointerCancel}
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
          {motion && glState !== "failed" ? (
            <CarouselCanvas
              items={items}
              onReady={onRenderer}
              onFail={onGlFail}
              onDispose={onGlDispose}
            />
          ) : null}
        </div>

        <div className="mx-auto mt-3 grid w-full max-w-[1600px] shrink-0 grid-cols-12 items-end gap-10 px-14">
          {/* Kiri bawah: kategori, deskripsi, tautan. */}
          {/* Wadah dan tautan TIDAK diberi key: fokus keyboard pada "View
              case" tidak hilang saat proyek berganti. Animasi ganti hanya di
              teks (elemen ber-key). */}
          <div className="col-span-6">
            <p
              key={`cat-${current.slug}`}
              className="index-swap text-clay font-mono text-[11px] tracking-[0.18em] uppercase"
            >
              {current.category ?? "Project"}
            </p>
            <p
              key={`desc-${current.slug}`}
              className="index-swap text-ink mt-2 line-clamp-2 text-[clamp(1rem,1.25vw,1.25rem)] leading-snug tracking-[-0.01em]"
              style={{ animationDelay: "70ms" }}
            >
              {current.shortDesc}
            </p>
            <Link
              href={`/projects/${current.slug}`}
              className="bg-ink text-cream hover:bg-rust group focus-visible:outline-clay mt-3 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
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
              onClick={() => active > 0 && step(-1)}
              aria-disabled={active === 0}
              aria-label="Previous project"
              className={navBtn}
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => active < n - 1 && step(1)}
              aria-disabled={active === n - 1}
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

/** Batas atas ukuran judul besar (sama dengan sebelumnya). */
const TITLE_MAX = "min(8vw, 9svh, 8.5rem)";
/** Lama animasi keluar + jeda terakhir (ms); setelahnya judul lama dilepas. */
const TITLE_OUT_MS = 450;
/** Pergantian dalam jangka ini dianggap gulir cepat: tanpa animasi keluar. */
const TITLE_BUSY_MS = 380;

/**
 * Judul besar carousel: SELALU satu baris, di dalam SATU wadah bertopeng
 * setinggi tepat satu baris (`overflow: clip`).
 *
 * - Ukuran: setiap judul diukur pada ukuran maksimum (`TITLE_MAX`); bila
 *   lebih lebar dari wadah, ia diperkecil dengan faktor `--fit` sampai muat.
 *   Tinggi wadah tetap (satu baris ukuran maksimum), judul yang diperkecil
 *   duduk di dasar baris, jadi tidak ada yang melompat.
 * - Pergantian: judul lama keluar dan judul baru masuk per huruf dengan
 *   stagger, keduanya di dalam wadah yang sama — tidak pernah terlihat di
 *   luar baris. Arah mengikuti arah gulir: maju = lama naik, baru dari bawah;
 *   mundur = kebalikannya (`data-dir`).
 * - Gulir cepat: hanya ada DUA lapis sekaligus (yang sedang tampil menjadi
 *   "lama", yang terakhir menjadi "baru"); lapis lebih tua langsung dibuang.
 * - Gerak dikurangi: tanpa animasi; judul lama disembunyikan seketika.
 */
function BigTitle({ title, index }: { title: string; index: number }) {
  const [layers, setLayers] = useState<{
    cur: string;
    curIndex: number;
    prev: string | null;
    dir: "up" | "down";
    serial: number;
    /** Pergantian sebelumnya masih baru: ini gulir cepat. */
    busy: boolean;
  }>({
    cur: title,
    curIndex: index,
    prev: null,
    dir: "up",
    serial: 0,
    busy: false,
  });

  if (title !== layers.cur) {
    setLayers({
      cur: title,
      curIndex: index,
      // Gulir cepat: judul perantara tidak dianimasikan keluar — hanya yang
      // terakhir yang masuk, jadi tidak ada lapisan yang menumpuk.
      prev: layers.busy ? null : layers.cur,
      dir: index >= layers.curIndex ? "up" : "down",
      serial: layers.serial + 1,
      busy: true,
    });
  }

  useEffect(() => {
    if (layers.serial === 0) return;
    const out = window.setTimeout(
      () => setLayers((l) => (l.prev === null ? l : { ...l, prev: null })),
      TITLE_OUT_MS,
    );
    const calm = window.setTimeout(
      () => setLayers((l) => ({ ...l, busy: false })),
      TITLE_BUSY_MS,
    );
    return () => {
      window.clearTimeout(out);
      window.clearTimeout(calm);
    };
  }, [layers.serial]);

  const boxRef = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      data-testid="carousel-title"
      data-dir={layers.dir}
      className="relative z-10 mx-auto w-full max-w-[1600px] shrink-0 px-14"
    >
      {/* Wadah topeng: tinggi satu baris ukuran maksimum. */}
      <div
        data-testid="carousel-title-mask"
        className="relative w-full"
        style={{
          height: `calc(${TITLE_MAX} * 1.12)`,
          overflow: "clip",
          ["--title-h" as string]: `calc(${TITLE_MAX} * 1.12)`,
        }}
      >
        {layers.prev !== null ? (
          <TitleLine
            key={`out-${layers.serial}`}
            text={layers.prev}
            state="out"
            dir={layers.dir}
            boxRef={boxRef}
          />
        ) : null}
        <TitleLine
          key={`in-${layers.serial}`}
          text={layers.cur}
          state={layers.serial === 0 ? "rest" : "in"}
          dir={layers.dir}
          boxRef={boxRef}
        />
      </div>
    </div>
  );
}

/** Satu judul utuh satu baris, diperkecil agar muat lebar wadah. */
function TitleLine({
  text,
  state,
  dir,
  boxRef,
}: {
  text: string;
  state: "in" | "out" | "rest";
  dir: "up" | "down";
  boxRef: React.RefObject<HTMLDivElement | null>;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  // Ukur pada ukuran maksimum, lalu tulis faktor muat ke --fit (tanpa render
  // ulang React). Diulang saat lebar wadah berubah.
  useEffect(() => {
    const el = ref.current;
    const box = boxRef.current;
    if (!el || !box) return;
    const fit = () => {
      el.style.setProperty("--fit", "1");
      const avail = el.parentElement?.clientWidth ?? 0;
      const need = el.scrollWidth;
      const f = avail > 0 && need > avail ? avail / need : 1;
      el.style.setProperty("--fit", f.toFixed(4));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [boxRef, text]);

  const chars = Array.from(text);
  // Huruf yang keluar mulai dari ujung yang searah gerak; stagger pendek dan
  // dibatasi supaya judul panjang tetap selesai cepat.
  // Keluar cepat (stagger total ≤ 90 ms); masuk menunggu sampai yang keluar
  // hampir lewat, supaya dua judul tidak bertumpuk di dalam baris.
  const per =
    state === "out"
      ? Math.min(6, 90 / Math.max(1, chars.length))
      : Math.min(14, 180 / Math.max(1, chars.length));
  return (
    <p
      ref={ref}
      data-title-state={state}
      className={cn(
        "absolute inset-x-0 bottom-0 mx-auto w-max max-w-none text-center leading-[1.12] font-semibold tracking-[-0.055em] whitespace-nowrap",
        state === "out" && "pointer-events-none",
      )}
      style={{ fontSize: `calc(${TITLE_MAX} * var(--fit, 1))` }}
    >
      {chars.map((ch, i) => (
        <span
          key={i}
          className={cn(
            "inline-block",
            state === "in" && (dir === "up" ? "title-in-up" : "title-in-down"),
            state === "out" &&
              (dir === "up" ? "title-out-up" : "title-out-down"),
          )}
          style={
            state === "rest"
              ? undefined
              : {
                  animationDelay: `${Math.round((state === "in" ? 170 : 0) + i * per)}ms`,
                }
          }
        >
          {ch === " " ? "\u00a0" : ch}
        </span>
      ))}
    </p>
  );
}

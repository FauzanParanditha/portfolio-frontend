"use client";

import { Odometer } from "@/components/site/Odometer";
import type { ProcessStep } from "@/content/process";
import { useMotionPanel } from "@/hooks/use-motion-panel";
import { lerpFactor } from "@/lib/scrollMotion";
import {
  activeStep,
  cardPose,
  containerSvh,
  frameAt,
} from "@/lib/processMotion";
import { cn } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");
/** Faktor lerp visual per bingkai 60 fps (penghalusan ala guliran halus). */
const SMOOTH = 0.16;
/** Ukuran header kecil judul setelah mengecil (px). */
const SMALL_TITLE_PX = 40;

/**
 * "How I build" sebagai panel menempel (lg+, gerak tidak dikurangi).
 *
 * Kontainer tinggi + panel `sticky top-0 h-svh` dengan SATU latar diam (tinta
 * + satu cahaya bara statis). Posisi gulir halaman adalah satu-satunya
 * sumber: `u` (layar yang sudah digulir di dalam kontainer) dihaluskan dengan
 * lerp per rAF, lalu `frameAt(u)` dan `cardPose` (lib/processMotion) memberi
 * nilai gerak. Yang ditulis per bingkai HANYA `transform` dan `opacity` —
 * tanpa filter, tanpa bayangan yang bergerak, tanpa lapisan layar penuh yang
 * digeser. React dirender ulang hanya saat langkah aktif berganti.
 *
 *   1. Masuk: huruf judul raksasa naik dari topeng (sekali).
 *   2. Pembuka: judul raksasa, penanda SCROLL di kanan, dan teks pembuka
 *      tepat di bawah judul. Kartu bukti langkah 1 menunggu pudar di bawah.
 *   3. Judul mengecil (scale, origin kiri-atas) menjadi header kecil; teks
 *      pembuka memudar; kartu langkah 1 naik ke tempatnya; penghitung, meta,
 *      dan baris langkah muncul.
 *   4. Pindah langkah: kartu berikutnya masuk dari kanan menutupi kartu
 *      sekarang, yang keluar ke kiri sambil mengecil dan memudar; isi kartu
 *      bergeser berlawanan. Teks langkah lama naik keluar, baru dari bawah.
 *
 * Semua isi keempat langkah tetap ada di DOM (daftar berurutan) untuk
 * pembaca layar; yang tidak aktif hanya disembunyikan secara visual.
 */
export function ProcessStage({
  steps,
  visuals,
  intro,
  meta,
  repoUrl,
}: {
  steps: ProcessStep[];
  visuals: ReactNode[];
  intro: string;
  meta: string[];
  repoUrl: string;
}) {
  const n = steps.length;
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLParagraphElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Panel ini hanya tampil di lg+ dengan gerak penuh; di luar itu tidak ada
  // pendengar gulir atau loop.
  const motion = useMotionPanel();

  useEffect(() => {
    const box = boxRef.current;
    if (!motion || !box) return;
    let visual = 0;
    let target = 0;
    let raf = 0;
    let last = 0;
    let shown = -1;
    let small = 0.2;

    const measure = () => {
      const t = titleRef.current;
      if (!t) return;
      const fs = parseFloat(getComputedStyle(t).fontSize) || 200;
      // Judul raksasa minimal 6rem (clamp di kelasnya); batas bawah ini hanya
      // menjaga bila ukuran belum terbaca.
      small = SMALL_TITLE_PX / Math.max(fs, 96);
      // Meta + tautan duduk tepat di kanan header kecil.
      const m = metaRef.current;
      if (m) m.style.left = `${Math.round(t.offsetWidth * small + 28)}px`;
    };

    const read = () => {
      const rect = box.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      if (rect.top < vh * 0.7) titleRef.current?.setAttribute("data-in", "");
      return Math.max(0, -rect.top / vh);
    };

    /** Muncul/hilang dengan opacity + translateY saja. */
    const fade = (el: HTMLElement | null, o: number, dy: number) => {
      if (!el) return;
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
    };

    const paint = (u: number) => {
      const f = frameAt(u, n);
      const t = titleRef.current;
      if (t) {
        const s = 1 + (small - 1) * f.shrink;
        t.style.transform = `scale(${s.toFixed(4)})`;
      }
      if (cueRef.current) cueRef.current.style.opacity = f.cue.toFixed(3);
      fade(introRef.current, f.intro, (1 - f.intro) * -16);
      if (introRef.current)
        introRef.current.style.visibility =
          f.intro < 0.02 ? "hidden" : "visible";
      fade(metaRef.current, f.chrome, (1 - f.chrome) * 10);
      if (metaRef.current)
        metaRef.current.style.visibility =
          f.chrome < 0.02 ? "hidden" : "visible";
      fade(counterRef.current, f.chrome, (1 - f.chrome) * 10);
      fade(rowRef.current, f.chrome, (1 - f.chrome) * 16);
      if (fillRef.current) {
        const fill = ((f.step + 1) / n) * f.chrome;
        fillRef.current.style.transform = `scaleX(${fill.toFixed(4)})`;
      }
      // Dek kartu: di fase pembuka tampil pudar di bawah teks pembuka (mengisi
      // ruang tanpa menempel ke judul), lalu naik ke tempatnya saat judul
      // mengecil.
      fade(deckRef.current, 0.16 + 0.84 * f.card, (1 - f.card) * 300);
      for (let i = 0; i < n; i++) {
        const p = cardPose(i, f.step);
        const card = cardRefs.current[i];
        if (card) {
          card.style.visibility = p.visible ? "visible" : "hidden";
          if (p.visible) {
            card.style.transform = `translate3d(${p.x.toFixed(2)}%, 0, 0) scale(${p.scale.toFixed(4)})`;
            card.style.opacity = p.opacity.toFixed(3);
            card.style.zIndex = String(p.z);
          }
        }
        const inner = innerRefs.current[i];
        if (inner && p.visible) {
          inner.style.transform = `translate3d(${p.inner.toFixed(1)}px, 0, 0)`;
        }
      }
      const a = activeStep(f.step, n);
      if (a !== shown) {
        shown = a;
        setActive(a);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(64, now - last) : 1000 / 60;
      last = now;
      visual += (target - visual) * lerpFactor(SMOOTH, dt);
      if (Math.abs(target - visual) < 0.0005) visual = target;
      paint(visual);
      if (visual !== target && !document.hidden)
        raf = requestAnimationFrame(tick);
      else last = 0;
    };

    const onScroll = () => {
      if (document.hidden) return;
      const rect = box.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // Jauh dari layar: tidak ada yang perlu digambar.
      if (rect.bottom < -vh || rect.top > vh * 1.5) return;
      target = read();
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    visual = target = read();
    paint(visual);
    // Kembali ke tab: gulir yang terlewat selama tersembunyi dibaca ulang.
    const onVis = () => {
      if (!document.hidden) onScroll();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [motion, n]);

  return (
    <div
      ref={boxRef}
      data-testid="process-container"
      className="relative"
      style={{ height: `${containerSvh(n)}svh` }}
    >
      <div className="bg-ink sticky top-0 h-svh overflow-hidden">
        {/* Latar diam: satu cahaya bara statis. Tidak bergerak, tidak
            berganti — tidak ada sambungan antarlangkah. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 60% at 62% 48%, rgba(255,90,31,0.2), transparent 70%), radial-gradient(45% 55% at 8% 100%, rgba(122,40,8,0.55), transparent 70%)",
          }}
        />

        {/* Dek kartu bukti: satu-satunya yang bergerak menyamping. */}
        <div
          ref={deckRef}
          aria-hidden="true"
          className="absolute inset-x-0 top-[19%] bottom-[32%] opacity-0"
        >
          <div className="relative mx-auto h-full w-[min(72%,62rem)]">
            {steps.map((step, i) => (
              <div
                key={step.label}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                data-card={i}
                className="absolute inset-0 flex items-center will-change-transform"
                style={{ visibility: i === 0 ? "visible" : "hidden" }}
              >
                <div className="w-full overflow-hidden rounded-[1.5rem] shadow-[0_40px_80px_-40px_rgba(255,90,31,0.35)]">
                  <div
                    ref={(el) => {
                      innerRefs.current[i] = el;
                    }}
                  >
                    {visuals[i]}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lapisan teks. Di bawah pil navigasi (pt ±96 px). */}
        <div className="relative z-10 mx-auto flex h-full w-full max-w-[1400px] flex-col px-14 pt-24 pb-10">
          <div className="relative flex items-start justify-between">
            <div className="relative">
              <h2
                ref={titleRef}
                id="process-title"
                className="process-title text-cream origin-top-left text-[clamp(6rem,13vw,12.5rem)] leading-[0.86] font-semibold tracking-[-0.055em] whitespace-nowrap will-change-transform"
              >
                {Array.from("How I build").map((ch, i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    className="inline-block overflow-hidden pb-[0.08em] align-bottom"
                  >
                    <span
                      className="process-char inline-block"
                      style={{ animationDelay: `${i * 35}ms` }}
                    >
                      {ch === " " ? " " : ch}
                    </span>
                  </span>
                ))}
                <span className="sr-only">How I build</span>
              </h2>

              {/* Pembuka: tepat di bawah judul raksasa, satu kelompok. */}
              <div ref={introRef} className="mt-6 max-w-2xl">
                <p className="text-cream/85 text-lg leading-relaxed">{intro}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
                  <p className="text-dust font-mono text-[12px] tracking-[0.14em] uppercase">
                    {meta.join(" · ")}
                  </p>
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ember-hot hover:text-peach focus-visible:outline-ember inline-flex min-h-11 items-center gap-2 rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    Read the backend on GitHub
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </a>
                </div>
              </div>

              {/* Meta + tautan: muncul di samping header kecil. */}
              <div
                ref={metaRef}
                className="absolute top-0 left-64 flex h-[36px] items-center gap-6 opacity-0"
                style={{ visibility: "hidden" }}
              >
                <p className="text-dust font-mono text-[12px] tracking-[0.14em] whitespace-nowrap uppercase">
                  {meta.join(" · ")}
                </p>
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ember-hot hover:text-peach focus-visible:outline-ember inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Backend on GitHub
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </a>
              </div>
            </div>

            {/* Penanda SCROLL di samping judul raksasa. */}
            <div
              ref={cueRef}
              aria-hidden="true"
              className="text-cream/80 absolute top-[1.2rem] right-0 flex flex-col items-center gap-3 font-mono text-[11px] tracking-[0.2em]"
            >
              <span className="bg-cream/60 block h-24 w-px" />
              SCROLL
            </div>

            {/* Penghitung odometer. */}
            <p
              ref={counterRef}
              aria-hidden="true"
              data-testid="process-counter"
              data-value={`${pad(active + 1)}-${pad(n)}`}
              className="text-cream flex items-center text-[clamp(2rem,2.8vw,2.75rem)] leading-none font-light tracking-[-0.05em] tabular-nums opacity-0"
            >
              <Odometer value={pad(active + 1)} />
              <span className="mx-[0.25em] inline-block h-[0.06em] w-[0.7em] bg-current" />
              <span>{pad(n)}</span>
            </p>
          </div>

          {/* Baris langkah: garis kemajuan + keempat langkah (yang tidak
              aktif disembunyikan secara visual, tetap ada untuk pembaca
              layar). */}
          <div ref={rowRef} className="mt-auto opacity-0">
            <div
              aria-hidden="true"
              className="bg-cream/20 h-px w-full overflow-hidden"
            >
              <div
                ref={fillRef}
                className="bg-ember h-full origin-left"
                style={{ transform: "scaleX(0)" }}
              />
            </div>
            <ol aria-label="Steps" className="mt-6 grid">
              {steps.map((step, i) => {
                const state =
                  i === active ? "active" : i < active ? "before" : "after";
                return (
                  <li
                    key={step.label}
                    data-step-state={state}
                    className={cn(
                      "col-start-1 row-start-1 grid grid-cols-12 gap-10 transition-[opacity,transform] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
                      state === "active" && "opacity-100",
                      state === "before" &&
                        "pointer-events-none -translate-y-3 opacity-0",
                      state === "after" &&
                        "pointer-events-none translate-y-3 opacity-0",
                    )}
                  >
                    <div className="col-span-5">
                      <p className="text-ember-hot font-mono text-[12px] tracking-[0.14em] uppercase">
                        {pad(i + 1)} / {pad(n)} &nbsp;[ {step.label} ]
                      </p>
                      <h3 className="text-cream mt-3 text-[clamp(1.75rem,2.6vw,2.6rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance">
                        {step.title}
                      </h3>
                    </div>
                    <div className="col-span-7">
                      <p className="text-cream/85 text-[16px] leading-relaxed">
                        {step.body}
                      </p>
                      <ul
                        className="mt-4 flex flex-wrap gap-2"
                        aria-label="Deliverables"
                      >
                        {step.deliverables.map((d) => (
                          <li
                            key={d}
                            className="border-cream/20 text-cream/90 rounded-full border bg-white/[0.04] px-3 py-1 text-[13px]"
                          >
                            {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

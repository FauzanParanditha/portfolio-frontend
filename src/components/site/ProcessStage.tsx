"use client";

import { Odometer } from "@/components/site/Odometer";
import type { ProcessStep } from "@/content/process";
import { lerpFactor } from "@/lib/helix";
import {
  activeStep,
  containerSvh,
  frameAt,
  slideCovered,
  slideOffset,
} from "@/lib/processMotion";
import { cn } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");
/** Faktor lerp visual per bingkai 60 fps (penghalusan ala guliran halus). */
const SMOOTH = 0.12;
/** Ukuran header kecil judul setelah mengecil (px). */
const SMALL_TITLE_PX = 40;
/** Geser berlawanan media di dalam slide yang sedang masuk (px). */
const MEDIA_SHIFT = 80;

/**
 * Nada latar per langkah: cahaya bara di tempat berbeda, supaya tiap slide
 * terasa sebagai "layar" sendiri.
 */
const SLIDE_BG = [
  "radial-gradient(60% 70% at 78% 40%, rgba(255,90,31,0.32), transparent 70%), radial-gradient(50% 60% at 10% 100%, rgba(122,40,8,0.7), transparent 70%), #160c07",
  "radial-gradient(60% 70% at 25% 30%, rgba(255,125,58,0.28), transparent 70%), radial-gradient(60% 60% at 95% 95%, rgba(122,40,8,0.8), transparent 70%), #1d0e07",
  "radial-gradient(70% 60% at 70% 90%, rgba(255,90,31,0.36), transparent 70%), radial-gradient(40% 50% at 0% 0%, rgba(255,201,163,0.08), transparent 70%), #140a06",
  "radial-gradient(60% 70% at 50% 20%, rgba(255,125,58,0.3), transparent 70%), radial-gradient(70% 60% at 100% 100%, rgba(122,40,8,0.75), transparent 70%), #241209",
];

/**
 * "How I build" sebagai panel menempel (lg+, gerak tidak dikurangi).
 *
 * Kontainer tinggi + panel `sticky top-0 h-svh`. Posisi gulir halaman adalah
 * satu-satunya sumber: `u` (layar yang sudah digulir di dalam kontainer)
 * dihaluskan dengan lerp per rAF, lalu `frameAt(u)` (lib/processMotion)
 * memberi semua nilai gerak. Nilai ditulis LANGSUNG ke gaya elemen — React
 * hanya dirender ulang saat langkah aktif berganti (penghitung, teks).
 *
 *   1. Masuk: huruf judul raksasa naik dari topeng (sekali, saat bagian
 *      mendekati layar).
 *   2. Pembuka: judul raksasa + penanda SCROLL + teks pembuka; lalu judul
 *      mengecil (transform: scale, origin kiri-atas) menjadi header kecil.
 *   3. Penghitung, meta, dan baris langkah muncul dari blur.
 *   4. Pindah langkah: slide berikutnya masuk dari kanan menutupi yang
 *      sekarang; kartu bukti di dalamnya bergeser berlawanan (parallax dalam
 *      bingkai). Teks langkah berganti: lama naik keluar, baru dari bawah
 *      (arahnya mengikuti arah gulir, karena posisi relatif ke langkah aktif).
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
  const chromeRefs = useRef<(HTMLElement | null)[]>([]);
  const fillRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mediaRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scrimRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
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
      // Judul raksasa minimal 6rem (clamp di kelasnya); batas bawah ini
      // hanya menjaga bila ukuran belum terbaca.
      small = SMALL_TITLE_PX / Math.max(fs, 96);
      // Meta + tautan duduk tepat di kanan header kecil.
      const metaEl = chromeRefs.current[0];
      if (metaEl)
        metaEl.style.left = `${Math.round(t.offsetWidth * small + 28)}px`;
    };

    const read = () => {
      const rect = box.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // Huruf judul naik sekali saat bagian mendekati layar.
      if (rect.top < vh * 0.7) titleRef.current?.setAttribute("data-in", "");
      return Math.max(0, -rect.top / vh);
    };

    const paint = (u: number) => {
      const f = frameAt(u, n);
      const t = titleRef.current;
      if (t) {
        const s = 1 + (small - 1) * f.shrink;
        t.style.transform = `scale(${s.toFixed(4)})`;
      }
      if (cueRef.current) cueRef.current.style.opacity = f.cue.toFixed(3);
      const introEl = introRef.current;
      if (introEl) {
        introEl.style.opacity = f.intro.toFixed(3);
        introEl.style.transform = `translate3d(0, ${((1 - f.intro) * -14).toFixed(1)}px, 0)`;
        introEl.style.filter =
          f.intro < 0.999 ? `blur(${((1 - f.intro) * 12).toFixed(1)}px)` : "";
        introEl.style.visibility = f.intro < 0.02 ? "hidden" : "visible";
      }
      chromeRefs.current.forEach((el, k) => {
        if (!el) return;
        el.style.opacity = f.chrome.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - f.chrome) * 14).toFixed(1)}px, 0)`;
        el.style.filter =
          f.chrome < 0.999 ? `blur(${((1 - f.chrome) * 12).toFixed(1)}px)` : "";
        // Hanya meta (berisi tautan) yang dikeluarkan dari urutan fokus saat
        // tak terlihat. Baris langkah tetap terbaca pembaca layar.
        if (k === 0)
          el.style.visibility = f.chrome < 0.02 ? "hidden" : "visible";
      });
      if (fillRef.current) {
        const fill = ((f.step + 1) / n) * f.chrome;
        fillRef.current.style.transform = `scaleX(${fill.toFixed(4)})`;
      }
      for (let i = 0; i < n; i++) {
        const x = slideOffset(i, f.step);
        const c = slideCovered(i, f.step);
        const slide = slideRefs.current[i];
        if (slide) {
          slide.style.transform = `translate3d(${(x * 100).toFixed(3)}%, 0, 0)`;
          slide.style.visibility = x >= 1 || c >= 1 ? "hidden" : "visible";
        }
        const media = mediaRefs.current[i];
        if (media) {
          const shift = -x * MEDIA_SHIFT - c * (MEDIA_SHIFT / 2);
          media.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
        }
        const scrim = scrimRefs.current[i];
        if (scrim) scrim.style.opacity = (c * 0.6).toFixed(3);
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
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [n]);

  return (
    <div
      ref={boxRef}
      data-testid="process-container"
      className="relative"
      style={{ height: `${containerSvh(n)}svh` }}
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Slide layar penuh per langkah; kartu bukti sebagai "media". */}
        <div aria-hidden="true" className="absolute inset-0">
          {steps.map((step, i) => (
            <div
              key={step.label}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              data-slide={i}
              className="absolute inset-0 overflow-hidden shadow-[-40px_0_80px_rgba(0,0,0,0.45)] will-change-transform"
              style={{ background: SLIDE_BG[i % SLIDE_BG.length], zIndex: i }}
            >
              <div
                ref={(el) => {
                  mediaRefs.current[i] = el;
                }}
                className="absolute inset-x-0 top-[17%] bottom-[31%] mx-auto flex w-[min(74%,64rem)] items-center will-change-transform"
              >
                <div className="w-full">{visuals[i]}</div>
              </div>
              {/* Scrim: teks di baris bawah tetap terbaca; makin gelap saat
                  slide ini tertutup slide berikutnya. */}
              <div className="from-ink via-ink/70 pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t to-transparent" />
              <div
                ref={(el) => {
                  scrimRefs.current[i] = el;
                }}
                className="bg-ink pointer-events-none absolute inset-0 opacity-0"
              />
            </div>
          ))}
        </div>

        {/* Lapisan teks. Di bawah pil navigasi (pt ±96 px). */}
        <div className="relative z-10 mx-auto flex h-full w-full max-w-[1400px] flex-col px-14 pt-24 pb-10">
          <div className="relative flex items-start justify-between">
            <div className="relative">
              <h2
                ref={titleRef}
                id="process-title"
                className="process-title text-cream origin-top-left text-[clamp(6rem,14.5vw,14rem)] leading-[0.86] font-semibold tracking-[-0.055em] whitespace-nowrap will-change-transform"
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
              {/* Meta + tautan: muncul di samping header kecil. */}
              <div
                ref={(el) => {
                  chromeRefs.current[0] = el;
                }}
                className="absolute top-0 left-64 flex h-[36px] items-center gap-6 opacity-0"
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
              ref={(el) => {
                chromeRefs.current[1] = el;
              }}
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

          <div className="relative mt-auto">
            {/* Pembuka (fase awal): paragraf, meta, tautan. */}
            <div ref={introRef} className="absolute bottom-0 left-0 max-w-2xl">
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

            {/* Baris langkah: garis kemajuan + keempat langkah (yang tidak
                aktif disembunyikan secara visual, tetap ada untuk pembaca
                layar). */}
            <div
              ref={(el) => {
                chromeRefs.current[2] = el;
              }}
              className="opacity-0"
            >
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
                        "col-start-1 row-start-1 grid grid-cols-12 gap-10 transition-[opacity,transform,filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                        state === "active" && "opacity-100",
                        state === "before" &&
                          "pointer-events-none -translate-y-3.5 opacity-0 blur-[12px]",
                        state === "after" &&
                          "pointer-events-none translate-y-3.5 opacity-0 blur-[12px]",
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
    </div>
  );
}

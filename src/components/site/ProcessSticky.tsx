"use client";

import type { ProcessStep } from "@/content/process";
import { useStickyStep } from "@/hooks/use-sticky-step";
import { cn } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

/** Jarak guliran per langkah. */
export const PROCESS_STEP = "30svh";

/**
 * Panel "How I build" yang menempel (lg+, gerak tidak dikurangi).
 *
 * Penghitung "1 — 4", garis kemajuan empat ruas, label `[ MODEL ]`, judul,
 * paragraf, dan deliverable yang muncul bertahap. Visual tiap langkah disapu
 * masuk dari kiri (clip-path) saat langkahnya aktif.
 *
 * Teks yang ditumpuk untuk animasi disembunyikan dari pembaca layar; mereka
 * mendapat daftar langkah lengkap (sr-only) dalam urutan yang wajar. Tombol
 * langkah di kanan menggulir ke langkah itu — berguna bagi pengguna keyboard.
 */
export function ProcessSticky({
  steps,
  visuals,
  intro,
  repoUrl,
}: {
  steps: ProcessStep[];
  visuals: ReactNode[];
  intro: string;
  repoUrl: string;
}) {
  const { active, containerRef, containerStyle, markerProps, scrollToStep } =
    useStickyStep(steps.length, PROCESS_STEP);

  return (
    <div ref={containerRef} className="relative" style={containerStyle}>
      {steps.map((step, i) => (
        <div key={step.label} {...markerProps(i)} />
      ))}

      <div className="ember-glow sticky top-0 h-svh">
        <div className="mx-auto grid h-full w-full max-w-[1400px] grid-cols-12 grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-x-10 gap-y-4 px-14 pt-24 pb-8 xl:gap-y-5 xl:pt-28 xl:pb-10">
          {/* Atas: judul, penghitung. */}
          <h2 className="text-cream col-span-8 self-end text-[clamp(2rem,3vw,3rem)] leading-none font-semibold tracking-[-0.045em]">
            How I build
          </h2>
          <p
            aria-hidden="true"
            className="text-cream col-span-4 text-right text-[clamp(2.5rem,4vw,3.75rem)] leading-none font-light tracking-[-0.05em] tabular-nums"
          >
            {active + 1}
            <span className="mx-[0.2em] inline-block h-[0.06em] w-[0.8em] translate-y-[-0.26em] bg-current align-middle" />
            {steps.length}
          </p>

          {/* Tengah: visual langkah (disapu masuk) dan pembuka. */}
          <div aria-hidden="true" className="relative col-span-8 min-h-0">
            {visuals.map((visual, i) => (
              <div
                key={steps[i].label}
                className={cn(
                  "absolute inset-0 transition-[clip-path,opacity,transform] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]",
                  i === active
                    ? "opacity-100 [clip-path:inset(0_0_0_0)]"
                    : i < active
                      ? "-translate-y-3 opacity-0 [clip-path:inset(0_0_0_0)]"
                      : "opacity-100 [clip-path:inset(0_100%_0_0)]",
                )}
              >
                {visual}
              </div>
            ))}
          </div>
          <div className="col-span-4 flex min-h-0 flex-col">
            <p className="text-cream/70 text-[14px] leading-relaxed xl:text-[15px]">
              {intro}
            </p>
            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-ember-hot hover:text-peach focus-visible:outline-ember mt-2 inline-flex min-h-11 items-center gap-2 self-start rounded-full text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Read the backend on GitHub
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>

          {/* Garis kemajuan empat ruas; tiap ruas juga tombol ke langkahnya. */}
          <nav aria-label="Process steps" className="col-span-12">
            <ol className="grid grid-cols-4 gap-2">
              {steps.map((step, i) => (
                <li key={step.label}>
                  <button
                    type="button"
                    onClick={() => scrollToStep(i)}
                    aria-current={i === active ? "step" : undefined}
                    className={cn(
                      "focus-visible:outline-ember group flex min-h-11 w-full flex-col justify-start gap-2 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2",
                      i === active
                        ? "text-cream"
                        : "text-cream/40 hover:text-cream/75",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="bg-cream/15 block h-px w-full overflow-hidden"
                    >
                      <span
                        className="bg-ember block h-full origin-left transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        style={{ transform: `scaleX(${i <= active ? 1 : 0})` }}
                      />
                    </span>
                    <span className="flex items-baseline gap-3">
                      <span className="font-mono text-[11px] tabular-nums">
                        0{i + 1}
                      </span>
                      <span className="text-[15px] font-medium">
                        {step.label}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          {/* Bawah: label + judul (kiri), paragraf + deliverable (kanan). */}
          <div aria-hidden="true" className="col-span-5 grid">
            {steps.map((step, i) => (
              <div
                key={step.label}
                className={cn(
                  "col-start-1 row-start-1 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  i === active ? "opacity-100" : "translate-y-3 opacity-0",
                )}
              >
                <p className="text-ember-hot font-mono text-[13px] tracking-[0.14em] uppercase">
                  [ {step.label} ]
                </p>
                <p className="text-cream mt-2 text-[clamp(1.6rem,2.5vw,2.5rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance">
                  {step.title}
                </p>
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="col-span-7 grid">
            {steps.map((step, i) => (
              <div
                key={step.label}
                className={cn(
                  "col-start-1 row-start-1 transition-opacity duration-500",
                  i === active ? "opacity-100" : "opacity-0",
                )}
              >
                <p className="text-cream/80 text-[14px] leading-relaxed xl:text-[15px]">
                  {step.body}
                </p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {step.deliverables.map((d, j) => (
                    <li
                      key={d}
                      style={{
                        transitionDelay:
                          i === active ? `${120 + j * 70}ms` : "0ms",
                      }}
                      className={cn(
                        "border-cream/15 text-cream/85 rounded-full border px-3 py-1 text-[13px] transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                        i === active
                          ? "opacity-100"
                          : "translate-y-2 opacity-0",
                      )}
                    >
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Untuk pembaca layar: keempat langkah, lengkap dan berurutan. */}
      <ol className="sr-only">
        {steps.map((step, i) => (
          <li key={step.label}>
            <h3>
              Step {i + 1} of {steps.length}, {step.label}: {step.title}
            </h3>
            <p>{step.body}</p>
            <ul aria-label="Deliverables">
              {step.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

import { ProcessVisual } from "@/components/site/ProcessVisual";
import {
  BACKEND_REPO_URL,
  PROCESS_INTRO,
  PROCESS_META,
  PROCESS_STEPS,
} from "@/content/process";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";

/**
 * "How I build" — empat langkah kerja yang terlihat di repo backend situs ini,
 * ditulis dalam bahasa manfaat; kartu kode di sampingnya adalah buktinya
 * (isi dan sumbernya: src/content/process.ts). Komponen SERVER.
 *
 * Empat blok tinggi, masing-masing dengan PARALLAX BERLAPIS lewat
 * scroll-driven animations CSS (`view-timeline` per blok). Dari yang paling
 * lambat ke paling cepat: cahaya bara di latar, nomor langkah raksasa
 * bergaris luar, kartu visual (panel di dalamnya sedikit berbeda kecepatan),
 * lalu chip deliverable yang bertahap. Halaman bergulir biasa; tidak ada
 * JavaScript per bingkai.
 *
 * Dipilih menggantikan panel menempel: kedalaman parallax butuh isi yang
 * benar-benar bergerak melewati layar, dan kartu visual kini setinggi isinya
 * (tidak ada ruang kosong, tidak terpotong di 1024×768).
 *
 * Tanpa dukungan `animation-timeline`, atau bila gerak dikurangi, tampilannya
 * diam dan rapi — urutan dan isinya sama.
 */
export function ProcessSteps() {
  return (
    // overflow-clip, bukan hidden: lapisan parallax boleh keluar batas blok
    // tanpa menjadikan bagian ini wadah gulir.
    <section
      id="process"
      aria-labelledby="process-title"
      className="band-ink ember-glow grain relative overflow-clip"
    >
      <div className="mx-auto w-full max-w-[1400px] px-5 pt-24 pb-12 sm:px-8 md:pt-32 lg:px-14">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          <h2
            id="process-title"
            className="text-cream text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.92] font-semibold tracking-[-0.05em] lg:col-span-5"
          >
            How I build
          </h2>
          <div className="lg:col-span-7">
            <p className="text-cream/70 max-w-2xl text-base leading-relaxed md:text-lg">
              {PROCESS_INTRO}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
              <p className="text-dust font-mono text-[12px] tracking-[0.14em] uppercase">
                {PROCESS_META.join(" · ")}
              </p>
              <a
                href={BACKEND_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ember-hot hover:text-peach focus-visible:outline-ember inline-flex min-h-11 items-center gap-2 rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Read the backend on GitHub
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>
            </div>
          </div>
        </div>

        <ol className="flex flex-col">
          {PROCESS_STEPS.map((step, i) => (
            <li
              key={step.label}
              id={`process-step-${i}`}
              className="process-step relative grid scroll-mt-40 gap-8 py-12 md:gap-10 md:py-24 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-28"
            >
              {/* Lapis 1 — paling lambat: cahaya bara. */}
              <div
                aria-hidden="true"
                className="px px-glow pointer-events-none absolute inset-y-0 -z-10 w-[70%] opacity-70 max-lg:inset-x-0 lg:right-[-8%]"
                style={{
                  backgroundImage:
                    "radial-gradient(50% 45% at 55% 50%, rgba(255,90,31,0.22), transparent 70%)",
                }}
              />

              <div className="lg:col-span-5">
                <p className="text-ember-hot font-mono text-[12px] tracking-[0.14em] uppercase">
                  {String(i + 1).padStart(2, "0")} /{" "}
                  {String(PROCESS_STEPS.length).padStart(2, "0")} &nbsp;[{" "}
                  {step.label} ]
                </p>
                <h3 className="text-cream mt-4 text-[clamp(2rem,3.4vw,3.25rem)] leading-[1] font-semibold tracking-[-0.045em] text-balance">
                  {step.title}
                </h3>
                <p className="text-cream/75 mt-5 text-base leading-relaxed md:text-[17px]">
                  {step.body}
                </p>
                {/* Lapis 4 — paling cepat: chip, bertahap. */}
                <ul
                  className="mt-6 flex flex-wrap gap-2"
                  aria-label="Deliverables"
                >
                  {step.deliverables.map((d, j) => (
                    <li
                      key={d}
                      className="px px-chip border-cream/15 text-cream/85 rounded-full border bg-white/[0.03] px-3 py-1 text-[13px]"
                      style={{ "--i": j } as CSSProperties}
                    >
                      {d}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                aria-hidden="true"
                className="relative min-w-0 lg:col-span-7"
              >
                {/* Lapis 2: nomor raksasa bergaris luar di belakang kartu (md+; di
                    ponsel ia menimpa chip). */}
                <span className="px px-num pointer-events-none absolute -top-[0.42em] -left-[0.08em] text-[clamp(8rem,17vw,16rem)] leading-none font-semibold tracking-[-0.06em] text-transparent select-none [-webkit-text-stroke:1.5px_rgba(247,242,234,0.18)] max-md:hidden lg:-left-[0.3em]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {/* Lapis 3: kartu visual. */}
                {/* Di ponsel kartu dipotong rendah dengan tepi bawah memudar:
                    cukup untuk melihat jenis buktinya tanpa memanjangkan
                    halaman. */}
                <div className="px px-card relative max-md:max-h-60 max-md:overflow-hidden max-md:[mask-image:linear-gradient(to_bottom,#000_70%,transparent)]">
                  <ProcessVisual kind={step.visual} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

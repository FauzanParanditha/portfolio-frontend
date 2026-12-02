import { ProcessStage } from "@/components/site/ProcessStage";
import { ProcessVisual } from "@/components/site/ProcessVisual";
import {
  BACKEND_REPO_URL,
  PROCESS_INTRO,
  PROCESS_META,
  PROCESS_STEPS,
} from "@/content/process";
import { ArrowUpRight } from "lucide-react";

/**
 * "How I build" — empat langkah kerja yang terlihat di repo backend situs ini,
 * ditulis dalam bahasa manfaat; kartu kode adalah buktinya (isi dan
 * sumbernya: src/content/process.ts). Komponen SERVER.
 *
 * Dua tampilan dari data yang sama, dipilih dengan CSS saja:
 *   - lg+ dan gerak tidak dikurangi → ProcessStage: panel menempel dengan
 *     judul raksasa yang mengecil, kartu bukti yang masuk dari kanan di atas
 *     latar diam, dan baris langkah yang berganti (digerakkan gulir).
 *   - selain itu → empat blok bertumpuk biasa.
 *
 * Latar animasi `ember-glow` hanya di tampilan bertumpuk: di panel menempel
 * ia menggeser background-position terus-menerus di bawah bagian setinggi
 * 550svh — biaya paint yang tidak perlu.
 *
 * Bagian ini diberi nama lewat `aria-label` (bukan `aria-labelledby`): tiap
 * tampilan punya judulnya sendiri dan hanya satu yang tampil.
 */
export function ProcessSteps() {
  const visuals = PROCESS_STEPS.map((step) => (
    <ProcessVisual key={step.label} kind={step.visual} />
  ));

  return (
    <section
      id="process"
      aria-label="How I build"
      className="band-ink grain relative overflow-clip"
    >
      <div className="hidden lg:motion-safe:block">
        <ProcessStage
          steps={PROCESS_STEPS}
          visuals={visuals}
          intro={PROCESS_INTRO}
          meta={PROCESS_META}
          repoUrl={BACKEND_REPO_URL}
        />
      </div>

      {/* Ponsel, tablet, gerak dikurangi: empat blok bertumpuk. */}
      <div className="ember-glow lg:motion-safe:hidden">
        <div className="mx-auto w-full max-w-[1400px] px-5 pt-24 pb-12 sm:px-8 md:pt-32 lg:px-14">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
            <h2 className="text-cream text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.92] font-semibold tracking-[-0.05em] lg:col-span-5">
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
                className="relative grid gap-8 py-12 md:gap-10 md:py-24 lg:grid-cols-12 lg:items-center lg:gap-12"
              >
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
                  <ul
                    className="mt-6 flex flex-wrap gap-2"
                    aria-label="Deliverables"
                  >
                    {step.deliverables.map((d) => (
                      <li
                        key={d}
                        className="border-cream/15 text-cream/85 rounded-full border bg-white/[0.03] px-3 py-1 text-[13px]"
                      >
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>
                {/* Di ponsel kartu dipotong rendah dengan tepi bawah memudar. */}
                <div
                  aria-hidden="true"
                  className="relative min-w-0 max-md:max-h-60 max-md:overflow-hidden max-md:[mask-image:linear-gradient(to_bottom,#000_70%,transparent)] lg:col-span-7"
                >
                  {visuals[i]}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

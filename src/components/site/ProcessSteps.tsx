import { ProcessSticky } from "@/components/site/ProcessSticky";
import { ProcessVisual } from "@/components/site/ProcessVisual";
import { PROFILE } from "@/content/profile";
import { BACKEND_REPO_URL, PROCESS_STEPS } from "@/content/process";
import { ArrowUpRight } from "lucide-react";

/**
 * "How I build" — empat langkah kerja yang terlihat di repo backend situs ini
 * (isi dan sumbernya: src/content/process.ts). Komponen SERVER.
 *
 * Seperti ProjectIndex, dua tampilan dipilih dengan CSS saja:
 *   - lg+ dan gerak tidak dikurangi → panel menempel (ProcessSticky);
 *   - selain itu → empat blok bertumpuk biasa.
 *
 * Pembuka bagian ini adalah paragraf "about" dari profil: ringkasan cara
 * kerja yang langkah-langkah di bawahnya buktikan.
 */
export function ProcessSteps() {
  const visuals = PROCESS_STEPS.map((step) => (
    <ProcessVisual key={step.label} kind={step.visual} />
  ));

  return (
    // overflow-clip, bukan hidden: `hidden` menjadikan bagian ini wadah gulir
    // dan mematikan `position: sticky` di dalamnya.
    <section
      id="process"
      aria-label="How I build"
      className="band-ink grain relative overflow-clip"
    >
      <div className="hidden lg:motion-safe:block">
        <ProcessSticky
          steps={PROCESS_STEPS}
          visuals={visuals}
          intro={PROFILE.about}
          repoUrl={BACKEND_REPO_URL}
        />
      </div>

      <div className="ember-glow relative mx-auto w-full max-w-[1400px] px-5 py-20 sm:px-8 md:py-32 lg:px-14 lg:motion-safe:hidden">
        <h2 className="text-cream text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.92] font-semibold tracking-[-0.05em]">
          How I build
        </h2>
        <p className="text-cream/70 mt-5 max-w-2xl text-base leading-relaxed md:text-lg">
          {PROFILE.about}
        </p>
        <RepoLink href={BACKEND_REPO_URL} />

        <ol className="mt-12 flex flex-col gap-12 md:mt-20 md:gap-16">
          {PROCESS_STEPS.map((step, i) => (
            <li
              key={step.label}
              className="grid gap-8 md:grid-cols-2 md:items-start md:gap-10"
            >
              <div>
                <p className="text-ember-hot font-mono text-[12px] tracking-[0.14em] uppercase">
                  {i + 1} / {PROCESS_STEPS.length} &nbsp;[ {step.label} ]
                </p>
                <h3 className="text-cream mt-3 text-3xl leading-tight font-semibold tracking-[-0.035em]">
                  {step.title}
                </h3>
                <p className="text-cream/75 mt-4 text-base leading-relaxed">
                  {step.body}
                </p>
                <ul
                  className="mt-5 flex flex-wrap gap-2"
                  aria-label="Deliverables"
                >
                  {step.deliverables.map((d) => (
                    <li
                      key={d}
                      className="border-cream/15 text-cream/85 rounded-full border px-3 py-1 text-[13px]"
                    >
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
              {/* Di ponsel visualnya dipotong rendah dengan tepi bawah memudar:
                  cukup untuk melihat jenis buktinya tanpa memanjangkan halaman. */}
              <div
                aria-hidden="true"
                className="max-h-56 min-w-0 overflow-hidden [mask-image:linear-gradient(to_bottom,#000_70%,transparent)] md:max-h-none md:[mask-image:none]"
              >
                {visuals[i]}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function RepoLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-ember-hot hover:text-peach focus-visible:outline-ember mt-4 inline-flex min-h-11 items-center gap-2 rounded-full font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      Read the backend on GitHub
      <ArrowUpRight aria-hidden="true" className="size-4" />
    </a>
  );
}

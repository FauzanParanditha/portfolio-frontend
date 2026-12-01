import type { Experience } from "@/types/experience";

/**
 * Riwayat pengalaman di beranda. Komponen SERVER.
 *
 * Bila belum ada satu pun entri (dikelola dari /admin/experiences), bagian
 * ini tidak dirender sama sekali — dan tautannya tidak ada di navigasi —
 * daripada menampilkan judul di atas ruang kosong.
 */
export const ExperienceSection = ({
  experiences,
}: {
  experiences: Experience[];
}) => {
  if (experiences.length === 0) return null;

  return (
    <section
      id="experience"
      aria-labelledby="experience-title"
      className="bg-cream text-ink pb-32 md:pb-48"
    >
      <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
        <h2
          id="experience-title"
          className="text-[clamp(2.75rem,5.5vw,5rem)] leading-[0.92] font-semibold tracking-[-0.05em]"
        >
          Experience
        </h2>

        <ol className="border-ink/10 mt-14 border-t md:mt-20">
          {experiences.map((exp) => (
            <li
              key={exp.id}
              className="border-ink/10 grid gap-6 border-b py-10 md:grid-cols-12 md:gap-10 md:py-14"
            >
              <p className="text-clay font-mono text-xs tracking-[0.16em] uppercase md:col-span-3">
                {exp.startDate} — {exp.isCurrent ? "Present" : "Finished"}
              </p>
              <div className="md:col-span-9">
                <h3 className="text-3xl leading-tight font-semibold tracking-[-0.035em] md:text-4xl">
                  {exp.title}{" "}
                  <span className="text-stone font-medium">
                    at {exp.company}
                  </span>
                </h3>
                {exp.description ? (
                  <p className="text-stone mt-5 max-w-3xl text-lg leading-relaxed">
                    {exp.description}
                  </p>
                ) : null}
                {(exp.highlights?.length ?? 0) > 0 ? (
                  <ul className="mt-6 grid gap-3 md:grid-cols-2">
                    {(exp.highlights ?? []).map((item, i) => (
                      <li key={i} className="flex gap-3 text-base">
                        <span
                          aria-hidden="true"
                          className="bg-ember mt-2.5 size-1.5 shrink-0 rounded-full"
                        />
                        {item.text}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {(exp.tags?.length ?? 0) > 0 ? (
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {(exp.tags ?? []).map((tag) => (
                      <li
                        key={tag.id + tag.name}
                        className="border-ink/12 text-ink/80 rounded-full border px-3 py-1 text-sm"
                      >
                        {tag.name}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

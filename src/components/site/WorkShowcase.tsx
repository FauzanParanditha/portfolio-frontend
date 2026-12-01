import { ProjectCover } from "@/components/site/ProjectCover";
import { ScaleFadeMedia } from "@/components/site/ScaleFadeMedia";
import type { Project } from "@/types/portfolio";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

/**
 * Proyek pilihan — "pinned split". Komponen SERVER.
 *
 * Kolom kiri (judul, kalimat pengantar, tautan ke semua proyek) menempel
 * selama kolom kanan — kartu proyek — bergulir di sampingnya. Penempelan
 * memakai `position: sticky`, bukan JavaScript: berjalan sejak HTML pertama
 * dan tidak bergantung pada hidrasi. Hanya bingkai sampul yang bergerak
 * (ScaleFadeMedia).
 */
export function WorkShowcase({
  projects,
  total,
}: {
  projects: Project[];
  total: number;
}) {
  if (projects.length === 0) return null;

  return (
    <section
      id="work"
      aria-labelledby="work-title"
      className="bg-cream text-ink pt-24 pb-32 md:pt-32 md:pb-48"
    >
      <div className="mx-auto grid w-full max-w-[1400px] gap-14 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-14">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <h2
              id="work-title"
              className="text-[clamp(2.75rem,5.5vw,5rem)] leading-[0.92] font-semibold tracking-[-0.05em]"
            >
              Selected work
            </h2>
            <p className="text-stone mt-6 max-w-sm text-lg leading-relaxed">
              A collection of digital experiences and solutions, focused on
              clean design and robust engineering.
            </p>
            <Link
              href="/projects"
              className="bg-ink text-cream hover:bg-rust group focus-visible:outline-clay mt-10 inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {total > projects.length
                ? `All ${total} projects`
                : "All projects"}
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
              />
            </Link>
          </div>
        </div>

        <ol className="flex flex-col gap-16 md:gap-20 lg:col-span-8">
          {projects.map((project, i) => (
            <li key={project.id}>
              <WorkCard project={project} priority={i === 0} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function WorkCard({
  project,
  priority,
}: {
  project: Project;
  priority?: boolean;
}) {
  const tags = project.tags?.map((t) => t.name) ?? [];
  return (
    // Satu tautan (judul) yang bidang kliknya diregangkan ke seluruh kartu
    // lewat ::after — nama tautannya tetap judul proyek saja, bukan seluruh
    // isi kartu.
    <article className="group relative">
      <ScaleFadeMedia className="aspect-[16/9] rounded-[1.75rem]">
        <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 motion-reduce:transition-none">
          <ProjectCover
            alt=""
            title={project.title}
            slug={project.slug}
            category={project.category}
            tags={tags}
            src={project.coverImageUrl}
            sizes="(min-width: 1024px) 60vw, 100vw"
            priority={priority}
          />
        </div>
      </ScaleFadeMedia>

      <div className="mt-7 grid gap-4 md:grid-cols-[1fr_auto] md:items-start md:gap-10">
        <div>
          <p className="text-clay font-mono text-[11px] tracking-[0.18em] uppercase">
            {[project.category, project.timeline].filter(Boolean).join(" · ")}
          </p>
          <h3 className="mt-3 text-3xl leading-tight font-semibold tracking-[-0.035em] text-balance md:text-4xl">
            <Link
              href={`/projects/${project.slug}`}
              className="focus-visible:after:outline-clay after:absolute after:inset-0 after:rounded-[2rem] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-8"
            >
              {project.title}
            </Link>
          </h3>
          <p className="text-stone mt-4 max-w-2xl text-lg leading-relaxed">
            {project.shortDesc}
          </p>
        </div>
        <span
          aria-hidden="true"
          className="border-ink/15 group-hover:bg-ember group-hover:border-ember hidden size-14 items-center justify-center rounded-full border transition-colors duration-300 md:flex"
        >
          <ArrowUpRight className="size-5 transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none" />
        </span>
      </div>
      {tags.length > 0 ? (
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
          {tags.map((tag) => (
            <li
              key={tag}
              className="border-ink/12 text-ink/80 rounded-full border px-3 py-1 text-sm"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

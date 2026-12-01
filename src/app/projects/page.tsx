import { GithubIcon } from "@/components/icons/BrandIcons";
import { ProjectSearch } from "@/components/projects/ProjectSearch";
import { CtaBand } from "@/components/site/CtaBand";
import { ProjectCover } from "@/components/site/ProjectCover";
import { SiteShell } from "@/components/site/SiteShell";
import { wideCards } from "@/lib/gridSpans";
import { safeHttpUrl } from "@/lib/safeUrl";
import { cn } from "@/lib/utils";
import {
  parseProjectsQuery,
  projectsHref,
  projectsMeta,
} from "@/lib/projectsMeta";
import { getProjectsPage, getUsedProjectTags } from "@/lib/server/portfolio";
import type { Project } from "@/types/portfolio";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

/**
 * Indeks proyek — komponen SERVER.
 *
 * Sebelumnya `"use client"` dengan SWR, sehingga HTML-nya (18,5 KB) tidak
 * memuat satu pun kartu proyek. Padahal ini halaman tujuan tombol
 * "View projects" di hero — kemungkinan halaman kedua yang dibuka recruiter.
 *
 * Kata kunci, filter tag, dan nomor halaman kini hidup di URL, bukan di state
 * React. Tiga akibatnya:
 *
 *   1. Isinya terkirim di HTML pertama, terbaca crawler dan koneksi lambat.
 *   2. Hasil pencarian/filter bisa di-bookmark dan dibagikan; tombol Back jalan.
 *   3. Filter tag dan paginasi dikerjakan DATABASE. Versi lama menyaring tag di
 *      browser atas satu halaman hasil, jadi memfilter di halaman 2 dengan tag
 *      yang hanya ada di halaman 1 menghasilkan kosong — dan jumlah halamannya
 *      salah.
 */

const PROJECTS_PER_PAGE = 6;

// Data proyek jarang berubah; segarkan tiap 5 menit seperti beranda.
export const revalidate = 300;

interface PageProps {
  searchParams: Promise<{ q?: string; tag?: string; page?: string }>;
}

/**
 * Tanpa ini /projects mewarisi judul dan canonical beranda dari root layout
 * (`canonical: "/"`), padahal halaman ini masuk sitemap: mesin pencari diberi
 * tahu bahwa indeks proyek adalah duplikat beranda. Aturannya ada di
 * `projectsMeta`.
 */
export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const query = parseProjectsQuery(await searchParams);
  // Daftar tag hanya dibutuhkan untuk mengesahkan filter tag; halaman
  // mengambilnya juga, dan cache `fetch` menyatukan keduanya.
  const knownTags = query.tag ? await getUsedProjectTags() : [];
  const { title, description, canonical, index } = projectsMeta(
    query,
    knownTags,
  );

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index, follow: true },
    // Metadata digabung dangkal: `openGraph`/`twitter` di sini MENGGANTI milik
    // root layout seluruhnya, jadi field yang ingin dipertahankan diulang.
    openGraph: {
      type: "website",
      siteName: "Paranditha",
      locale: "id_ID",
      title,
      description,
      url: canonical,
      images: [
        { url: "/opengraph-image", width: 1200, height: 630, alt: title },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: "@paranditha",
      images: ["/opengraph-image"],
    },
  };
}

export default async function ProjectsPage({ searchParams }: PageProps) {
  const { q, tag, page } = parseProjectsQuery(await searchParams);

  const [result, tagNames] = await Promise.all([
    getProjectsPage({ page, limit: PROJECTS_PER_PAGE, q, tag }),
    getUsedProjectTags(),
  ]);

  const { projects, total, totalPages } = result;
  const hasFilter = q !== "" || tag !== "";
  const wide = wideCards(projects.length);

  return (
    <SiteShell>
      {/* Kepala halaman: pita tinta yang menyambung ke navigasi. */}
      <section
        aria-labelledby="projects-title"
        className="band-ink ember-glow grain relative overflow-hidden"
      >
        <div className="mx-auto grid w-full max-w-[1400px] gap-8 px-5 pt-36 pb-20 sm:px-8 md:pt-44 md:pb-28 lg:grid-cols-12 lg:items-end lg:px-14">
          <h1
            id="projects-title"
            className="rise-in text-cream text-[clamp(3.25rem,8vw,8rem)] leading-[0.88] font-semibold tracking-[-0.055em] lg:col-span-7"
          >
            Selected <span className="text-ember-hot">works</span>
          </h1>
          <p
            className="rise-in text-cream/75 max-w-md text-lg leading-relaxed md:text-xl lg:col-span-5 lg:justify-self-end"
            style={{ animationDelay: "70ms" }}
          >
            A collection of digital experiences and solutions, focused on clean
            design and robust engineering.
          </p>
        </div>
      </section>

      <section
        aria-label="Search and filter"
        className="bg-cream text-ink mx-auto w-full max-w-[1400px] px-5 pt-14 sm:px-8 md:pt-20 lg:px-14"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <ProjectSearch initialQuery={q} />
          <p className="text-stone font-mono text-xs tracking-[0.16em] uppercase tabular-nums">
            {total} {total === 1 ? "project" : "projects"}
            {hasFilter ? " found" : ""}
          </p>
        </div>

        {/* Filter tag. Tautan biasa, bukan tombol — bisa dibuka di tab baru,
            dan berfungsi tanpa JavaScript sama sekali. */}
        {tagNames.length > 0 ? (
          <nav aria-label="Filter by tag" className="mt-8">
            <ul className="flex flex-wrap gap-2">
              {[
                { label: "All", value: "" },
                ...tagNames.map((n) => ({ label: n, value: n })),
              ].map((item) => {
                const current = tag === item.value;
                return (
                  <li key={item.label}>
                    <Link
                      href={projectsHref({ q, tag: item.value || undefined })}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "focus-visible:outline-clay flex min-h-11 items-center rounded-full border px-4 text-[15px] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2",
                        current
                          ? "bg-ink text-cream border-ink"
                          : "border-ink/15 bg-paper hover:border-ink/40",
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </section>

      <section
        aria-label="Projects"
        className="bg-cream text-ink mx-auto w-full max-w-[1400px] px-5 pt-14 pb-32 sm:px-8 md:pt-20 md:pb-48 lg:px-14"
      >
        {projects.length === 0 ? (
          <div className="bg-paper border-ink/[0.06] rounded-[2rem] border px-6 py-20 text-center">
            <p className="text-3xl font-semibold tracking-[-0.03em]">
              No projects found.
            </p>
            {hasFilter ? (
              <Link
                href="/projects"
                className="bg-ink text-cream hover:bg-rust focus-visible:outline-clay mt-8 inline-flex min-h-12 items-center rounded-full px-6 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Clear filters
              </Link>
            ) : null}
          </div>
        ) : (
          // Grid tanpa celah: lihat wideCards (src/lib/gridSpans.ts).
          <ul className="grid grid-flow-dense grid-cols-1 gap-x-6 gap-y-16 md:grid-cols-2 md:gap-y-20">
            {projects.map((project, i) => (
              <li key={project.id} className={cn(wide[i] && "md:col-span-2")}>
                <ProjectCard
                  project={project}
                  wide={wide[i]}
                  priority={i === 0}
                />
              </li>
            ))}
          </ul>
        )}

        {/* Paginasi: tautan biasa, jadi bisa dibuka di tab baru, di-crawl,
            dan tetap jalan tanpa JavaScript. */}
        {totalPages > 1 ? (
          <nav aria-label="Project pages" className="mt-20">
            <ul className="flex flex-wrap items-center justify-center gap-2">
              <li>
                {page > 1 ? (
                  <Link
                    href={projectsHref({ q, tag, page: page - 1 })}
                    rel="prev"
                    className={pagerClass}
                  >
                    Previous
                  </Link>
                ) : (
                  <span className={cn(pagerClass, "opacity-40")}>Previous</span>
                )}
              </li>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <li key={n}>
                  <Link
                    href={projectsHref({ q, tag, page: n })}
                    aria-current={n === page ? "page" : undefined}
                    aria-label={`Page ${n}`}
                    className={cn(
                      pagerClass,
                      "w-11 px-0 tabular-nums",
                      n === page && "bg-ink text-cream border-ink",
                    )}
                  >
                    {n}
                  </Link>
                </li>
              ))}
              <li>
                {page < totalPages ? (
                  <Link
                    href={projectsHref({ q, tag, page: page + 1 })}
                    rel="next"
                    className={pagerClass}
                  >
                    Next
                  </Link>
                ) : (
                  <span className={cn(pagerClass, "opacity-40")}>Next</span>
                )}
              </li>
            </ul>
          </nav>
        ) : null}
      </section>

      <CtaBand
        title="Interested in working together?"
        body="I'm always open to discussing new projects and opportunities."
        href="/#contact"
        label="Get in touch"
      />
    </SiteShell>
  );
}

const pagerClass =
  "border-ink/15 focus-visible:outline-clay flex h-11 items-center justify-center rounded-full border px-5 text-[15px] transition-colors hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2";

/** Kartu proyek di indeks. Tautan utama = judul, bidang kliknya seluas kartu. */
function ProjectCard({
  project,
  wide,
  priority,
}: {
  project: Project;
  wide: boolean;
  priority: boolean;
}) {
  // URL dari data API bisa berisi skema berbahaya (data lama); yang tidak
  // aman diperlakukan seperti kosong.
  const repoUrl = safeHttpUrl(project.repoUrl);
  const demoUrl = safeHttpUrl(project.demoUrl);
  const tags = project.tags.map((t) => t.name);

  return (
    <article className="group relative">
      <div
        className={cn(
          "relative overflow-hidden rounded-[1.75rem]",
          wide ? "aspect-[16/10] md:aspect-[21/9]" : "aspect-[16/10]",
        )}
      >
        <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 motion-reduce:transition-none">
          <ProjectCover
            alt=""
            title={project.title}
            slug={project.slug}
            category={project.category}
            tags={tags}
            src={project.coverImageUrl}
            sizes={
              wide
                ? "(min-width: 1400px) 1300px, 100vw"
                : "(min-width: 768px) 50vw, 100vw"
            }
            priority={priority}
          />
        </div>
      </div>

      <div className="mt-6 flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="text-clay font-mono text-[11px] tracking-[0.18em] uppercase">
            {[project.category, project.timeline].filter(Boolean).join(" · ")}
          </p>
          <h2 className="mt-3 text-2xl leading-tight font-semibold tracking-[-0.03em] text-balance md:text-3xl">
            <Link
              href={`/projects/${project.slug}`}
              className="focus-visible:after:outline-clay after:absolute after:inset-0 after:rounded-[2rem] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-8"
            >
              {project.title}
            </Link>
          </h2>
          <p className="text-stone mt-3 line-clamp-2 max-w-2xl text-base leading-relaxed md:text-lg">
            {project.shortDesc}
          </p>
          {tags.length > 0 ? (
            <p className="text-ink/70 mt-4 text-sm">{tags.join(" · ")}</p>
          ) : null}
        </div>

        {/* Tautan cepat di atas bidang klik kartu (z-10). */}
        <div className="relative z-10 flex shrink-0 gap-1">
          {repoUrl ? (
            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Source code for ${project.title}`}
              className={quickLinkClass}
            >
              <GithubIcon className="size-4" aria-hidden="true" />
            </a>
          ) : null}
          {demoUrl ? (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Live demo of ${project.title}`}
              className={quickLinkClass}
            >
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          ) : null}
          {!repoUrl && !demoUrl ? (
            <span
              aria-hidden="true"
              className="border-ink/15 group-hover:bg-ember group-hover:border-ember flex size-11 items-center justify-center rounded-full border transition-colors duration-300"
            >
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none" />
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

const quickLinkClass =
  "border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay flex size-11 items-center justify-center rounded-full border transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2";

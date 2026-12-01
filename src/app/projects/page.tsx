import { ProjectSearch } from "@/components/projects/ProjectSearch";
import { CtaBand } from "@/components/site/CtaBand";
import { ProjectIndex } from "@/components/site/ProjectIndex";
import { SiteShell } from "@/components/site/SiteShell";
import { cn } from "@/lib/utils";
import {
  parseProjectsQuery,
  projectsHref,
  projectsMeta,
} from "@/lib/projectsMeta";
import { getProjectsPage, getUsedProjectTags } from "@/lib/server/portfolio";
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

// Cukup untuk semua proyek saat ini dalam satu halaman indeks; paginasi tetap
// bekerja bila hasilnya lebih banyak.
const PROJECTS_PER_PAGE = 12;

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

      {projects.length === 0 ? (
        <section
          aria-label="Projects"
          className="bg-cream text-ink mx-auto w-full max-w-[1400px] px-5 pt-14 sm:px-8 md:pt-20 lg:px-14"
        >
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
        </section>
      ) : (
        // Indeks yang sama dengan beranda: menempel di layar lebar, daftar
        // kartu di ponsel dan saat gerak dikurangi.
        <ProjectIndex
          projects={projects}
          label={hasFilter ? "Results" : "All projects"}
        />
      )}

      <div className="bg-cream text-ink mx-auto w-full max-w-[1400px] px-5 pb-32 sm:px-8 md:pb-48 lg:px-14">
        {/* Paginasi: tautan biasa, jadi bisa dibuka di tab baru, di-crawl,
            dan tetap jalan tanpa JavaScript. */}
        {totalPages > 1 ? (
          <nav aria-label="Project pages" className="pt-16">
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
      </div>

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

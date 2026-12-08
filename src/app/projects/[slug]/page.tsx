import { GithubIcon } from "@/components/icons/BrandIcons";
import { ScreenshotGallery } from "@/components/projects/ScreenshotGallery";
import { BackendFlow } from "@/components/site/BackendFlow";
import { CtaBand } from "@/components/site/CtaBand";
import { ProjectCover } from "@/components/site/ProjectCover";
import { ScaleFadeMedia } from "@/components/site/ScaleFadeMedia";
import { SiteShell } from "@/components/site/SiteShell";
import { safeHttpUrl, safeImageSrc } from "@/lib/safeUrl";
import { getProjectBySlug } from "@/lib/server/portfolio";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

/** Satu-satunya proyek yang punya diagram alur (BackendFlow). */
const FLOW_SLUG = "registrar-payment-gateway";

/**
 * Halaman detail proyek — komponen SERVER.
 *
 * Sebelumnya `"use client"` dengan SWR. Akibatnya HTML-nya (16,7 KB) memuat
 * metadata saja: judul dan og:description benar, tapi deskripsi panjang,
 * challenge, solution, technical details, dan daftar fitur NOL kemunculan.
 * Justru bagian itu yang paling menunjukkan cara berpikir sebagai engineer,
 * dan justru itu yang tidak terbaca crawler.
 *
 * Sekaligus menghapus pengambilan data ganda: `layout.tsx` sudah mengambil
 * proyek di server untuk `generateMetadata`, lalu halaman ini mengambilnya lagi
 * di browser. Keduanya sekarang memakai `getProjectBySlug`, dan karena URL serta
 * opsinya sama, cache `fetch` Next menyatukannya jadi satu permintaan.
 *
 * Yang tersisa sebagai klien hanya galeri screenshot (lightbox) —
 * lihat ScreenshotGallery — dan gerak bingkai sampul (ScaleFadeMedia).
 */

// Data proyek jarang berubah; segarkan tiap 5 menit seperti halaman lain.
export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string }>;
}

// Baris "label — nilai" di kepala halaman (Timeline, Role).
const metaRowClass =
  "border-cream/15 flex items-baseline justify-between gap-6 border-b pb-3";
const metaLabelClass =
  "text-dust shrink-0 font-mono text-[11px] tracking-[0.16em] uppercase";
const metaValueClass = "text-cream min-w-0 text-right text-pretty";

const actionClass =
  "focus-visible:outline-ember text-cream/80 hover:text-cream flex min-h-11 items-center gap-2 rounded-full text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";

export default async function ProjectDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  // Slug tak dikenal -> 404 sungguhan, bukan halaman 200 bertulisan
  // "Project not found". Yang lama membuat mesin pencari mengindeks halaman
  // kosong sebagai halaman sah.
  if (!project) notFound();

  // URL di bawah diisi bebas lewat panel admin dan data lama bisa berisi
  // `javascript:`/`data:` (validator backend dulu longgar). Saring dulu: yang
  // tidak aman diperlakukan sama seperti kosong — tombol/gambarnya tidak
  // dirender sama sekali (ProjectCover menyaring cover-nya sendiri).
  const repoUrl = safeHttpUrl(project.repoUrl);
  const demoUrl = safeHttpUrl(project.demoUrl);

  // API mengembalikan objek {imageUrl, sortOrder}; galeri hanya butuh URL-nya,
  // diurutkan sesuai sortOrder.
  const screenshots = (project.screenshots ?? [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => safeImageSrc(s.imageUrl))
    .filter((url): url is string => url !== null);
  const technologies = project.tags?.map((t) => t.name) ?? [];
  const technicalDetails = Object.entries(
    project.technicalDetails ?? {},
  ).filter(([, value]) => value);
  const features = project.features ?? [];
  const results = project.results ?? [];

  return (
    <SiteShell>
      <section
        aria-labelledby="project-title"
        className="band-ink ember-glow grain relative overflow-hidden"
      >
        <div className="mx-auto w-full max-w-[1400px] px-5 pt-28 pb-20 sm:px-8 md:pt-32 md:pb-28 lg:px-14">
          {/* Bilah aksi: kembali di kiri, tautan proyek di kanan. Di ponsel
              teks "to Projects" disembunyikan secara visual saja. */}
          <div className="flex items-center justify-between gap-4">
            <Link href="/projects" className={actionClass}>
              <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
              Back <span className="max-sm:sr-only">to Projects</span>
            </Link>
            <div className="flex shrink-0 gap-5 whitespace-nowrap">
              {repoUrl ? (
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={actionClass}
                >
                  <GithubIcon className="size-4 shrink-0" aria-hidden="true" />{" "}
                  Code
                </a>
              ) : null}
              {demoUrl ? (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={actionClass}
                >
                  <ExternalLink
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />{" "}
                  Live Demo
                </a>
              ) : null}
            </div>
          </div>

          <div className="rise-in mt-16 flex flex-col gap-14 md:mt-24 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-4xl">
              {project.category ? (
                <p className="text-ember-hot font-mono text-xs tracking-[0.18em] uppercase">
                  {project.category}
                </p>
              ) : null}
              <h1
                id="project-title"
                className="text-cream mt-5 text-[clamp(2.75rem,6.5vw,6.5rem)] leading-[0.92] font-semibold tracking-[-0.05em] text-balance"
              >
                {project.title}
              </h1>
              {project.shortDesc ? (
                <p className="text-cream/75 mt-8 max-w-2xl text-lg leading-relaxed md:text-xl">
                  {project.shortDesc}
                </p>
              ) : null}
            </div>

            {/* Lebar kolom TETAP di layar lebar (dulu hanya `min-w`): tanpa itu
                kolom menyusut selebar isinya, dan nilai yang panjang — mis.
                "Lead Developer (backend & dashboard)" — menempel pada
                labelnya. Sekarang ada jarak, label tidak ikut menyusut, dan
                nilai yang panjang turun ke baris berikutnya, rata kanan. */}
            {project.timeline || project.role ? (
              <dl className="flex flex-col gap-4 text-base md:w-80 md:shrink-0">
                {project.timeline ? (
                  <div className={metaRowClass}>
                    <dt className={metaLabelClass}>Timeline</dt>
                    <dd className={metaValueClass}>{project.timeline}</dd>
                  </div>
                ) : null}
                {project.role ? (
                  <div className={metaRowClass}>
                    <dt className={metaLabelClass}>Role</dt>
                    <dd className={metaValueClass}>{project.role}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </div>
      </section>

      {/* Sampul: cover sungguhan bila ada, sampul dari data bila tidak. */}
      <section aria-label="Cover" className="bg-cream text-ink pt-14 md:pt-20">
        <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
          <ScaleFadeMedia className="aspect-[4/3] rounded-[2rem] sm:aspect-[16/9] lg:aspect-[21/9]">
            <ProjectCover
              title={project.title}
              slug={project.slug}
              category={project.category}
              tags={technologies}
              src={project.coverImageUrl}
              sizes="(min-width: 1400px) 1300px, 100vw"
              priority
            />
          </ScaleFadeMedia>
        </div>
      </section>

      <section
        aria-labelledby="overview-title"
        className="bg-cream text-ink py-24 md:py-40"
      >
        <div className="mx-auto grid w-full max-w-[1400px] gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-14">
          <h2
            id="overview-title"
            className="text-[clamp(2.25rem,4vw,3.5rem)] leading-none font-semibold tracking-[-0.045em] lg:col-span-4"
          >
            Overview
          </h2>
          <div className="lg:col-span-8">
            <p className="text-[clamp(1.35rem,2.2vw,2rem)] leading-snug font-medium tracking-[-0.02em] text-pretty">
              {project.longDescription}
            </p>
            {technologies.length > 0 ? (
              <ul
                className="mt-10 flex flex-wrap gap-2"
                aria-label="Technologies"
              >
                {technologies.map((tech, index) => (
                  <li
                    key={tech + index}
                    className="border-ink/15 bg-paper rounded-full border px-4 py-1.5 text-[15px]"
                  >
                    {tech}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </section>

      {/* Case study */}
      {project.challenge || project.solution || results.length > 0 ? (
        <section
          aria-labelledby="case-title"
          className="bg-cream text-ink pb-24 md:pb-40"
        >
          <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
            <h2
              id="case-title"
              className="text-[clamp(2.25rem,4vw,3.5rem)] leading-none font-semibold tracking-[-0.045em]"
            >
              Case Study
            </h2>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              {project.challenge ? (
                <div className="bg-paper border-ink/[0.06] rounded-[1.75rem] border p-8">
                  <h3 className="text-clay font-mono text-xs tracking-[0.16em] uppercase">
                    The Challenge
                  </h3>
                  <p className="mt-5 text-lg leading-relaxed">
                    {project.challenge}
                  </p>
                </div>
              ) : null}
              {project.solution ? (
                <div className="bg-paper border-ink/[0.06] rounded-[1.75rem] border p-8">
                  <h3 className="text-clay font-mono text-xs tracking-[0.16em] uppercase">
                    The Solution
                  </h3>
                  <p className="mt-5 text-lg leading-relaxed">
                    {project.solution}
                  </p>
                </div>
              ) : null}
            </div>
            {results.length > 0 ? (
              <div className="mt-16">
                <h3 className="text-2xl font-semibold tracking-[-0.03em]">
                  Key Results
                </h3>
                <ol className="mt-6 grid gap-x-10 md:grid-cols-2">
                  {results.map((result, index) => (
                    <li
                      key={result + index}
                      className="border-ink/10 flex gap-4 border-t py-5"
                    >
                      <span className="text-clay font-mono text-sm tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-lg leading-relaxed">{result}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Diagram alur — hanya untuk proyek yang memang digambarkannya. */}
      {project.slug === FLOW_SLUG ? (
        <section
          aria-labelledby="flow-title"
          className="bg-cream text-ink pb-24 md:pb-40"
        >
          <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
            {/* `site-fixed`: kartu diagram tetap gelap di kedua tema. */}
            <div className="band-ink site-fixed ember-glow grain relative overflow-hidden rounded-[1.75rem] p-6 shadow-[0_24px_48px_-32px_rgba(80,30,5,0.4)] md:p-10">
              <BackendFlow />
            </div>
          </div>
        </section>
      ) : null}

      {/* Spesifikasi & fitur */}
      {technicalDetails.length > 0 || features.length > 0 ? (
        <section
          aria-label="Specs and features"
          className="bg-cream text-ink pb-24 md:pb-40"
        >
          <div className="mx-auto grid w-full max-w-[1400px] gap-16 px-5 sm:px-8 lg:grid-cols-2 lg:gap-12 lg:px-14">
            {technicalDetails.length > 0 ? (
              <div>
                <h2 className="text-[clamp(2rem,3.4vw,3rem)] leading-none font-semibold tracking-[-0.045em]">
                  Technical Specs
                </h2>
                <dl className="border-ink/10 mt-10 border-t">
                  {technicalDetails.map(([key, value]) => (
                    <div
                      key={key}
                      className="border-ink/10 grid gap-2 border-b py-5 sm:grid-cols-[9rem_1fr] sm:gap-6"
                    >
                      <dt className="text-clay font-mono text-[11px] tracking-[0.16em] uppercase sm:pt-1">
                        {key}
                      </dt>
                      <dd className="text-lg leading-relaxed">
                        {String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}

            {features.length > 0 ? (
              <div>
                <h2 className="text-[clamp(2rem,3.4vw,3rem)] leading-none font-semibold tracking-[-0.045em]">
                  Key Features
                </h2>
                <ol className="mt-10 flex flex-col gap-3">
                  {features.map((feature, index) => (
                    <li
                      key={feature.text + index}
                      className="bg-paper border-ink/[0.06] flex items-start gap-5 rounded-[1.25rem] border px-6 py-5 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 motion-reduce:transition-none"
                    >
                      <span className="text-clay pt-1 font-mono text-sm tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-lg leading-relaxed">
                        {feature.text}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Galeri — grid dirender di HTML, lightbox-nya yang butuh klien */}
      {screenshots.length > 0 ? (
        <section className="bg-cream text-ink pb-24 md:pb-40">
          <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
            <h2 className="mb-12 text-[clamp(2rem,3.4vw,3rem)] leading-none font-semibold tracking-[-0.045em]">
              Gallery
            </h2>
            <ScreenshotGallery
              screenshots={screenshots}
              projectTitle={project.title}
            />
          </div>
        </section>
      ) : null}

      <div className="bg-cream text-ink mx-auto w-full max-w-[1400px] px-5 pb-24 sm:px-8 lg:px-14">
        <Link
          href="/projects"
          className="border-ink/15 hover:bg-ink hover:text-cream focus-visible:outline-clay inline-flex min-h-12 items-center gap-2 rounded-full border px-6 font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          View more works
        </Link>
      </div>

      <CtaBand
        title="Interested in similar solutions?"
        body="Let's discuss how I can help bring your ideas to life."
        href="/#contact"
        label="Get in touch"
      />
    </SiteShell>
  );
}

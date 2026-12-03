import { ProjectCover } from "@/components/site/ProjectCover";
import {
  ExternalLinks,
  type IndexItem,
  ProjectIndexSticky,
} from "@/components/site/ProjectIndexSticky";
import { safeHttpUrl } from "@/lib/safeUrl";
import type { Project } from "@/types/portfolio";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

/**
 * Indeks proyek yang menempel untuk /projects (hasil pencarian/filter).
 * Komponen SERVER.
 *
 * Dua tampilan dari data yang sama; hanya SATU yang tampil (dan ada di pohon
 * aksesibilitas) pada satu waktu, dipilih murni dengan CSS — tanpa menunggu
 * JavaScript, tanpa lompatan tata letak saat hidrasi:
 *
 *   - lg ke atas dan gerak tidak dikurangi → `ProjectIndexSticky`: daftar nama
 *     di kiri, sampul aktif di tengah, penghitung "03 — 06", nama besar, dan
 *     meta. Panelnya `position: sticky`; menggulir turun memajukan proyek.
 *   - di bawah lg, atau gerak dikurangi → daftar kartu biasa.
 *
 * Sampul dirender di sini (server) lalu dioper ke bagian klien sebagai node,
 * jadi `next/image` dan logika sampul tetap di server.
 */
export function ProjectIndex({
  projects,
  label,
  cta,
  id,
}: {
  projects: Project[];
  /** Judul bagian, mis. "Selected work" atau "12 projects". */
  label: string;
  /** Tautan di samping judul, mis. ke semua proyek. */
  cta?: { href: string; label: string };
  id?: string;
}) {
  if (projects.length === 0) return null;

  const items: IndexItem[] = projects.map((p) => ({
    slug: p.slug,
    title: p.title,
    category: p.category || undefined,
    timeline: p.timeline || undefined,
    role: p.role || undefined,
    shortDesc: p.shortDesc,
    tags: p.tags?.map((t) => t.name) ?? [],
    // Angka/hasil hanya bila datanya memang ada di proyek; tidak dikarang.
    result: p.results?.find((r) => r.trim() !== "") || undefined,
    // URL dari data API bisa berisi skema berbahaya (data lama); yang tidak
    // aman diperlakukan seperti kosong.
    repoUrl: safeHttpUrl(p.repoUrl) ?? undefined,
    demoUrl: safeHttpUrl(p.demoUrl) ?? undefined,
  }));

  // `priority` (preload) hanya di SATU salinan — kedua tampilan merender
  // sampul yang sama, dan preload ganda membuang bandwidth.
  const cover = (p: Project, sizes: string, priority = false) => (
    <ProjectCover
      alt=""
      title={p.title}
      slug={p.slug}
      category={p.category}
      tags={p.tags?.map((t) => t.name) ?? []}
      src={p.coverImageUrl}
      sizes={sizes}
      priority={priority}
    />
  );

  return (
    <section id={id} aria-label={label} className="bg-cream text-ink">
      {/* Tampilan menempel: lg+ dan gerak tidak dikurangi. */}
      <div className="hidden lg:motion-safe:block">
        <ProjectIndexSticky
          items={items}
          label={label}
          cta={cta}
          covers={projects.map((p) =>
            cover(p, "(min-width: 1400px) 640px, 45vw"),
          )}
        />
      </div>

      {/* Tampilan daftar: ponsel, tablet, dan gerak dikurangi. */}
      <div className="mx-auto w-full max-w-[1400px] px-5 py-20 sm:px-8 md:py-32 lg:px-14 lg:motion-safe:hidden">
        <IndexHeading label={label} cta={cta} />
        {/* Ponsel: baris ringkas (sampul kecil di kiri). md+: kartu dua kolom. */}
        <ol className="mt-10 grid gap-x-6 gap-y-8 md:mt-16 md:grid-cols-2 md:gap-y-14">
          {projects.map((p, i) => (
            <li key={p.slug}>
              <article className="group relative grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-4 md:block">
                <div className="relative aspect-square overflow-hidden rounded-[1rem] md:aspect-[16/9] md:rounded-[1.5rem]">
                  <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 motion-reduce:transition-none">
                    {cover(p, "(min-width: 768px) 50vw, 120px", i === 0)}
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-clay font-mono text-[10.5px] tracking-[0.16em] uppercase md:mt-5 md:text-[11px] md:tracking-[0.18em]">
                    {[p.category, p.timeline].filter(Boolean).join(" · ")}
                  </p>
                  <h3 className="mt-1.5 text-lg leading-tight font-semibold tracking-[-0.025em] text-balance md:mt-2 md:text-2xl md:tracking-[-0.03em]">
                    <Link
                      href={`/projects/${p.slug}`}
                      className="focus-visible:after:outline-clay after:absolute after:inset-0 after:rounded-[1.25rem] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4"
                    >
                      {p.title}
                    </Link>
                  </h3>
                  <p className="text-stone mt-1.5 line-clamp-2 text-sm leading-relaxed md:mt-2 md:text-base">
                    {p.shortDesc}
                  </p>
                  {items[i].result ? (
                    <p className="text-ink mt-2 text-sm font-medium">
                      {items[i].result}
                    </p>
                  ) : null}
                  {items[i].tags.length > 0 ? (
                    <p className="text-ink/60 mt-3 hidden text-sm md:block">
                      {items[i].tags.slice(0, 5).join(" · ")}
                    </p>
                  ) : null}
                  {items[i].repoUrl || items[i].demoUrl ? (
                    <div className="mt-3 flex gap-2">
                      <ExternalLinks item={items[i]} />
                    </div>
                  ) : null}
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function IndexHeading({
  label,
  cta,
}: {
  label: string;
  cta?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <h2 className="text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.92] font-semibold tracking-[-0.05em]">
        {label}
      </h2>
      {cta ? (
        <Link
          href={cta.href}
          className="bg-ink text-cream hover:bg-rust group focus-visible:outline-clay inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {cta.label}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
          />
        </Link>
      ) : null}
    </div>
  );
}

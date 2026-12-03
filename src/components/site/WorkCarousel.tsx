import { ProjectCover } from "@/components/site/ProjectCover";
import {
  type StageItem,
  WorkCarouselStage,
} from "@/components/site/WorkCarouselStage";
import { canOptimizeImage } from "@/lib/imageHosts";
import { safeImageSrc } from "@/lib/safeUrl";
import type { Project } from "@/types/portfolio";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

/**
 * "Selected work" di beranda — carousel melengkung. Komponen SERVER.
 *
 * Dua tampilan dari data yang sama, dipilih dengan CSS saja (tanpa lompatan
 * saat hidrasi):
 *
 *   - lg+ dan gerak tidak dikurangi → WorkCarouselStage: pita sampul WebGL di
 *     layar cekung, judul besar per huruf, penghitung odometer, Prev/Next.
 *   - di bawah lg, atau gerak dikurangi → deret kartu `scroll-snap`
 *     horizontal. Dipilih alih-alih WorkShowcase lama: bentuknya tetap
 *     "carousel" (menyamping, satu kartu per gesekan) dan jauh lebih pendek
 *     di ponsel; geraknya digerakkan pengguna sendiri, jadi aman untuk gerak
 *     dikurangi.
 *
 * Tekstur WebGL memakai optimizer Next yang SAMA ORIGIN
 * (`/_next/image?url=…`) supaya tidak terkena CORS; gambar yang tidak boleh
 * dioptimasi (host tak dikenal) atau tidak ada → sampul cadangan Canvas2D.
 */
export function WorkCarousel({
  projects,
  total,
}: {
  projects: Project[];
  total: number;
}) {
  if (projects.length === 0) return null;

  const label = "Selected work";
  const cta = {
    href: "/projects",
    label: total > projects.length ? `All ${total} projects` : "All projects",
  };

  const items: StageItem[] = projects.map((p) => {
    const src = safeImageSrc(p.coverImageUrl);
    return {
      slug: p.slug,
      title: p.title,
      category: p.category || undefined,
      tags: p.tags?.map((t) => t.name) ?? [],
      shortDesc: p.shortDesc,
      timeline: p.timeline || undefined,
      role: p.role || undefined,
      textureSrc:
        src && canOptimizeImage(src)
          ? `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=75`
          : null,
    };
  });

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
    <section
      id="work"
      aria-label={label}
      className="bg-cream text-ink overflow-x-clip"
    >
      <div className="hidden lg:motion-safe:block">
        <WorkCarouselStage
          items={items}
          label={label}
          cta={cta}
          covers={projects.map((p) => cover(p, "600px"))}
        />
      </div>

      {/* Ponsel, tablet, gerak dikurangi: deret scroll-snap. */}
      <div className="py-20 md:py-28 lg:motion-safe:hidden">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-end justify-between gap-6 px-5 sm:px-8 lg:px-14">
          <h2 className="text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.92] font-semibold tracking-[-0.05em]">
            {label}
          </h2>
          <Link
            href={cta.href}
            className="bg-ink text-cream hover:bg-rust group focus-visible:outline-clay inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {cta.label}
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
            />
          </Link>
        </div>
        <ol
          aria-label={`${label}: projects`}
          className="mt-10 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:thin] gap-4 overflow-x-auto px-5 pb-4 sm:scroll-px-8 sm:px-8 md:mt-14"
        >
          {projects.map((p, i) => (
            <li
              key={p.slug}
              className="w-[82vw] max-w-[30rem] shrink-0 snap-start md:w-[44vw]"
            >
              <article className="group relative">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[1.5rem]">
                  {cover(p, "(min-width: 768px) 44vw, 82vw", i === 0)}
                </div>
                <p className="text-clay mt-4 font-mono text-[11px] tracking-[0.18em] uppercase">
                  {[p.category, p.timeline].filter(Boolean).join(" · ")}
                </p>
                <h3 className="mt-2 text-xl leading-tight font-semibold tracking-[-0.03em] text-balance md:text-2xl">
                  <Link
                    href={`/projects/${p.slug}`}
                    className="focus-visible:after:outline-clay after:absolute after:inset-0 after:rounded-[1.5rem] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4"
                  >
                    {p.title}
                  </Link>
                </h3>
                <p className="text-stone mt-2 line-clamp-2 text-sm leading-relaxed md:text-base">
                  {p.shortDesc}
                </p>
                <ArrowUpRight
                  aria-hidden="true"
                  className="text-ink/40 group-hover:text-ink absolute top-4 right-4 size-5 transition-colors"
                />
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

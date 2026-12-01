import { ContactSection } from "@/components/ContactSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { FocusBento } from "@/components/site/FocusBento";
import { HomeHero } from "@/components/site/HomeHero";
import { SiteShell } from "@/components/site/SiteShell";
import { StackAccordion } from "@/components/site/StackAccordion";
import { StackMarquee } from "@/components/site/StackMarquee";
import { ProcessSteps } from "@/components/site/ProcessSteps";
import { ProjectIndex } from "@/components/site/ProjectIndex";
import {
  getExperiences,
  featuredProjectsPath,
  getFeaturedProjectsResponse,
  getProjectBySlug,
  getProjectIndex,
  getTags,
} from "@/lib/server/portfolio";
import { groupSkills } from "@/lib/skills";
import type { PlaygroundResponse } from "@/components/site/ApiPlayground";
import { describeItems, toPreview } from "@/lib/jsonPreview";
import type { Metadata } from "next";

/**
 * Beranda — komponen SERVER, tanpa 3D.
 *
 * Urutannya mengikuti AIDA: hero dengan playground API (perhatian) → indeks
 * proyek yang menempel (minat) → "How I build" dan bento contoh nyata
 * (keinginan) → keahlian, lalu kontak (aksi). Semua data diambil di sini, jadi
 * HTML pertama sudah memuat seluruh isi; JavaScript hanya menambah gerak,
 * playground, dan form kontak.
 *
 * Judul dan Open Graph memakai bawaan root layout; canonical disetel di sini
 * (root layout sengaja tidak punya bawaannya).
 */

// Proyek yang digambar diagram alur di bento. Tautan "Read the case" hanya
// dipasang bila proyeknya memang ada (dan tidak dihapus dari panel admin).
const FLOW_SLUG = "registrar-payment-gateway";

// Data portfolio jarang berubah; segarkan tiap 5 menit.
export const revalidate = 300;

// Hanya canonical: field lain (judul, deskripsi, Open Graph, robots) tetap
// diwarisi dari root layout. Jangan menambah `openGraph` di sini tanpa
// mengulang seluruh isinya — metadata digabung dangkal.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const [featuredResponse, index, experiences, tags, flowProject] =
    await Promise.all([
      getFeaturedProjectsResponse(),
      // Jumlah total ("All N projects"), slug dan tag untuk playground hero.
      getProjectIndex(),
      getExperiences(),
      getTags(),
      getProjectBySlug(FLOW_SLUG),
    ]);
  const featured = featuredResponse?.data ?? [];

  return (
    <SiteShell>
      <HomeHero
        playground={{
          initial: initialResponse(featuredResponse),
          tags: index.usedTags,
          projects: index.projects,
        }}
      />
      <StackMarquee names={tags.map((tag) => tag.name)} />
      <ProjectIndex
        id="work"
        projects={featured}
        label="Selected work"
        cta={{
          href: "/projects",
          label:
            index.total > featured.length
              ? `All ${index.total} projects`
              : "All projects",
        }}
      />
      <ProcessSteps />
      <FocusBento
        flowHref={flowProject ? `/projects/${flowProject.slug}` : undefined}
      />
      <StackAccordion groups={groupSkills(tags)} />
      <ExperienceSection experiences={experiences} />
      <ContactSection />
    </SiteShell>
  );
}

/**
 * Respons proyek unggulan yang SUDAH diambil untuk halaman ini, dipangkas
 * menjadi pratinjau JSON untuk playground hero. Dikirim sebagai pratinjau,
 * bukan respons utuh, supaya payload halaman tidak membawa proyek-proyek itu
 * dua kali. `null` bila API tidak terjangkau saat render.
 */
function initialResponse(json: unknown): PlaygroundResponse | null {
  if (!json) return null;
  return {
    path: featuredProjectsPath(),
    status: 200,
    ms: null,
    bytes: new TextEncoder().encode(JSON.stringify(json)).length,
    items: describeItems(json),
    preview: toPreview(json),
  };
}

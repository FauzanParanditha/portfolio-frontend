import { ContactSection } from "@/components/ContactSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { FocusBento } from "@/components/site/FocusBento";
import { HomeHero } from "@/components/site/HomeHero";
import { SiteShell } from "@/components/site/SiteShell";
import { StackAccordion } from "@/components/site/StackAccordion";
import { StackMarquee } from "@/components/site/StackMarquee";
import { WorkShowcase } from "@/components/site/WorkShowcase";
import {
  getExperiences,
  getFeaturedProjects,
  getProjectBySlug,
  getProjectsPage,
  getTags,
} from "@/lib/server/portfolio";
import { groupSkills } from "@/lib/skills";
import type { Project } from "@/types/portfolio";
import type { Metadata } from "next";

/**
 * Beranda — komponen SERVER, tanpa 3D.
 *
 * Urutannya mengikuti AIDA: hero dengan konsol API (perhatian) → profil &
 * bento berisi diagram alur backend (minat) → proyek pilihan yang menempel
 * dan akordeon keahlian (keinginan) → kontak (aksi). Semua data diambil di sini, jadi HTML pertama sudah memuat seluruh
 * isi; JavaScript hanya menambah gerak dan form kontak.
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
  const [featured, { total }, experiences, tags, flowProject] =
    await Promise.all([
      getFeaturedProjects(),
      // Hanya untuk jumlah total di tautan "All N projects".
      getProjectsPage({ page: 1, limit: 1 }),
      getExperiences(),
      getTags(),
      getProjectBySlug(FLOW_SLUG),
    ]);

  return (
    <SiteShell>
      <HomeHero projects={featured.map(toConsoleProject)} />
      <StackMarquee names={tags.map((tag) => tag.name)} />
      <FocusBento
        flowHref={flowProject ? `/projects/${flowProject.slug}` : undefined}
      />
      <WorkShowcase
        projects={featured}
        // `total` dari meta API bisa cacat (bukan angka).
        total={Number.isFinite(total) ? total : featured.length}
      />
      <StackAccordion groups={groupSkills(tags)} />
      <ExperienceSection experiences={experiences} />
      <ContactSection />
    </SiteShell>
  );
}

/** Hanya field yang ditampilkan konsol hero yang dikirim ke klien. */
function toConsoleProject(project: Project) {
  return {
    slug: project.slug,
    title: project.title,
    category: project.category || undefined,
    timeline: project.timeline || undefined,
    role: project.role || undefined,
    tags: project.tags?.map((tag) => tag.name) ?? [],
  };
}

import { ContactSection } from "@/components/ContactSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { FocusBento } from "@/components/site/FocusBento";
import { HomeHero } from "@/components/site/HomeHero";
import { SiteShell } from "@/components/site/SiteShell";
import { StackAccordion } from "@/components/site/StackAccordion";
import { StackMarquee } from "@/components/site/StackMarquee";
import { WorkCarousel } from "@/components/site/WorkCarousel";
import { ProcessSteps } from "@/components/site/ProcessSteps";
import {
  getExperiences,
  getFeaturedProjects,
  getProjectBySlug,
  getProjectIndex,
  getTags,
} from "@/lib/server/portfolio";
import { groupSkills } from "@/lib/skills";
import type { Metadata } from "next";

/**
 * Beranda — komponen SERVER, tanpa 3D.
 *
 * Urutannya mengikuti AIDA: hero dengan kalimat pencari proyek (perhatian) → carousel
 * proyek pilihan (minat) → "How I build" dan bento contoh nyata
 * (keinginan) → keahlian, lalu kontak (aksi). Semua data diambil di sini, jadi
 * HTML pertama sudah memuat seluruh isi; JavaScript hanya menambah gerak,
 * kalimat pencari, dan form kontak.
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
  const [featured, index, experiences, tags, flowProject] = await Promise.all([
    getFeaturedProjects(),
    // Jumlah total ("All N projects") dan ringkasan proyek untuk kalimat
    // pencari di hero.
    getProjectIndex(),
    getExperiences(),
    getTags(),
    getProjectBySlug(FLOW_SLUG),
  ]);

  return (
    <SiteShell>
      <HomeHero projects={index.finder} />
      <StackMarquee names={tags.map((tag) => tag.name)} />
      <WorkCarousel
        projects={featured}
        total={Math.max(index.total, featured.length)}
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

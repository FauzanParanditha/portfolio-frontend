import { ContactSection } from "@/components/ContactSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { HomeHero } from "@/components/site/HomeHero";
import { SiteShell } from "@/components/site/SiteShell";
import { StackAccordion } from "@/components/site/StackAccordion";
import { StackMarquee } from "@/components/site/StackMarquee";
import { WorkCarousel } from "@/components/site/WorkCarousel";
import { ProcessSteps } from "@/components/site/ProcessSteps";
import { getAssistantStatus } from "@/lib/server/assistant";
import {
  getExperiences,
  getFeaturedProjects,
  getProjectIndex,
  getTags,
} from "@/lib/server/portfolio";
import { groupSkills } from "@/lib/skills";
import type { Metadata } from "next";

/**
 * Beranda — komponen SERVER, tanpa 3D.
 *
 * Urutannya mengikuti AIDA: hero dengan kalimat pencari proyek (perhatian) →
 * carousel proyek pilihan (minat) → "How I build" (keinginan) → keahlian,
 * lalu kontak (aksi). Semua data diambil di sini, jadi
 * HTML pertama sudah memuat seluruh isi; JavaScript hanya menambah gerak,
 * kalimat pencari, kartu asisten, dan form kontak.
 *
 * Judul dan Open Graph memakai bawaan root layout; canonical disetel di sini
 * (root layout sengaja tidak punya bawaannya).
 */

// Data portfolio jarang berubah; segarkan tiap 5 menit.
export const revalidate = 300;

// Hanya canonical: field lain (judul, deskripsi, Open Graph, robots) tetap
// diwarisi dari root layout. Jangan menambah `openGraph` di sini tanpa
// mengulang seluruh isinya — metadata digabung dangkal.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const [featured, index, experiences, tags, assistant] = await Promise.all([
    getFeaturedProjects(),
    // Jumlah total ("All N projects") dan ringkasan proyek untuk kalimat
    // pencari di hero.
    getProjectIndex(),
    getExperiences(),
    getTags(),
    // Nama & titik status kartu "Ask my assistant"; gagal = kartu tanpa titik.
    getAssistantStatus(),
  ]);

  return (
    <SiteShell>
      <HomeHero
        projects={index.finder}
        marquee={<StackMarquee names={tags.map((tag) => tag.name)} />}
      />
      <WorkCarousel
        projects={featured}
        total={Math.max(index.total, featured.length)}
      />
      <ProcessSteps />
      <StackAccordion groups={groupSkills(tags)} />
      <ExperienceSection experiences={experiences} />
      <ContactSection assistant={assistant} />
    </SiteShell>
  );
}

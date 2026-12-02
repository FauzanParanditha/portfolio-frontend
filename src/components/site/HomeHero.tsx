import { ProjectFinder } from "@/components/site/ProjectFinder";
import type { FinderProject } from "@/lib/finder";
import { PROFILE } from "@/content/profile";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/**
 * Hero beranda — "editorial split". Komponen SERVER; satu-satunya bagian
 * klien adalah kartu di kanan.
 *
 * Kiri: nama, judul utama, satu kalimat peran, dua ajakan. Kanan: kalimat
 * pencari proyek ("Show me [web apps] built with [Go]") — "gambar" hero yang
 * bisa dicoba siapa saja, berisi proyek sungguhan, dengan respons API asli
 * untuk developer di balik tautan kecil.
 *
 * Gerak masuk memakai utility CSS `rise-in` dengan jeda bertahap 70 ms, jadi
 * mulai begitu markup di-parse dan diam bila pengguna meminta gerak
 * dikurangi.
 */
export function HomeHero({
  projects,
  marquee,
}: {
  /** Ringkasan semua proyek untuk kalimat pencari. */
  projects: FinderProject[];
  /**
   * Pita berjalan di dasar hero. Dirender DI DALAM bagian hero supaya latar
   * bara hero tetap terlihat di atas dan di bawah pita yang dimiringkan.
   */
  marquee?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="hero-title"
      className="band-ink ember-glow grain relative overflow-hidden"
    >
      <div className="mx-auto grid w-full max-w-[1400px] grid-cols-1 gap-14 px-5 pt-32 pb-24 sm:px-8 md:pt-40 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-14 lg:pt-44 lg:pb-28">
        <div className="flex flex-col lg:col-span-6">
          <Rise delay={0}>
            <p className="text-dust font-mono text-xs tracking-[0.18em] uppercase">
              {PROFILE.name} &middot; {PROFILE.role}
            </p>
          </Rise>

          {/* Judul dipadatkan ke intinya dan dibiarkan selebar kolom, dengan
              ukuran yang mengecil bersama layar: dua sampai tiga baris, tidak
              menumpuk menjadi menara kata. Sisa headline profil menjadi
              kalimat pembuka di bawahnya. */}
          <Rise delay={70}>
            <h1
              id="hero-title"
              className="text-cream mt-7 text-[clamp(2.75rem,4.6vw,4.75rem)] leading-[0.98] font-semibold tracking-[-0.045em]"
            >
              Building reliable web{" "}
              <span
                aria-hidden="true"
                className="ember-fluid inline-block h-[0.72em] w-[1.6em] rounded-full align-[-0.04em] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)]"
              />{" "}
              <span className="text-ember-hot">applications.</span>
            </h1>
          </Rise>

          <Rise delay={140}>
            <p className="text-cream/75 mt-8 max-w-2xl text-lg leading-relaxed text-pretty md:text-xl">
              Clean architecture, strong performance, and real impact. I&apos;m
              a backend-leaning fullstack programmer: I build Go APIs and
              Next.js interfaces that stay readable as the product grows.
            </p>
          </Rise>

          <Rise delay={210}>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/projects"
                className="bg-cream text-ink hover:bg-peach group focus-visible:outline-ember inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-7 text-base font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                View projects
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
                />
              </Link>
              <Link
                href="#contact"
                className="border-cream/20 text-cream hover:border-cream/50 focus-visible:outline-ember inline-flex min-h-13 items-center justify-center gap-2 rounded-full border bg-white/5 px-7 text-base font-medium backdrop-blur-sm transition-colors duration-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Get in touch
              </Link>
            </div>
          </Rise>
        </div>

        <Rise delay={160} className="min-w-0 lg:col-span-6 xl:pl-6">
          <ProjectFinder projects={projects} />
        </Rise>
      </div>
      {marquee ? <div className="pb-16 md:pb-24">{marquee}</div> : null}
    </section>
  );
}

function Rise({
  delay,
  className,
  children,
}: {
  delay: number;
  className?: string;
  children: ReactNode;
}) {
  const style: CSSProperties = { animationDelay: `${delay}ms` };
  return (
    <div className={cn("rise-in", className)} style={style}>
      {children}
    </div>
  );
}

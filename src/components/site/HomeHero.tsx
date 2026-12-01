import { PROFILE } from "@/content/profile";
import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/**
 * Hero beranda — "editorial split". Komponen SERVER, tanpa JavaScript.
 *
 * Kiri: nama, judul utama, satu kalimat peran, dua ajakan. Kanan: poster
 * bara berisi tumpukan teknologi yang memang disebut di profil (Go,
 * PostgreSQL, Next.js) — gambar yang jujur, bukan foto stok.
 *
 * Gerak masuk memakai utility CSS `rise-in` dengan jeda bertahap 70 ms, jadi
 * mulai begitu markup di-parse dan diam bila pengguna meminta gerak
 * dikurangi.
 */
export function HomeHero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="band-ink ember-glow grain relative overflow-hidden"
    >
      <div className="mx-auto grid w-full max-w-[1400px] gap-14 px-5 pt-32 pb-24 sm:px-8 md:pt-40 lg:grid-cols-12 lg:gap-10 lg:px-14 lg:pt-48 lg:pb-32">
        <div className="flex flex-col justify-end lg:col-span-8">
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
              className="text-cream mt-7 text-[clamp(2.75rem,5.6vw,5.75rem)] leading-[0.98] font-semibold tracking-[-0.045em]"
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

        <Rise delay={160} className="lg:col-span-4">
          <HeroPoster />
        </Rise>
      </div>
    </section>
  );
}

/** Poster kanan: cairan bara + tumpukan teknologi utama. Hiasan. */
function HeroPoster() {
  const lines = ["Go APIs", "PostgreSQL", "Next.js"];
  return (
    <div
      aria-hidden="true"
      className="ember-fluid grain relative aspect-[4/5] w-full overflow-hidden rounded-[2rem] shadow-[0_40px_80px_-40px_rgba(255,90,31,0.55)] max-lg:max-h-[26rem] max-lg:min-h-[20rem] sm:max-lg:aspect-[16/10] lg:max-w-[26rem] lg:justify-self-end"
    >
      <div className="text-ink absolute inset-0 flex flex-col justify-between p-6 sm:p-8">
        <div className="flex items-start justify-between font-mono text-[11px] tracking-[0.18em] uppercase">
          <span>Based in Indonesia</span>
          <ArrowDownRight className="size-5" />
        </div>
        <div className="flex flex-col">
          {lines.map((line, i) => (
            <span
              key={line}
              className={cn(
                "text-[clamp(2.25rem,4.2vw,3.6rem)] leading-[0.95] font-semibold tracking-[-0.05em]",
                i === 1 && "text-ink/60",
              )}
            >
              {line}
            </span>
          ))}
        </div>
      </div>
    </div>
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

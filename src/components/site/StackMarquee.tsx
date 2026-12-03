import { MarqueePause } from "@/components/site/MarqueePause";
import { Fragment } from "react";

/**
 * Pita berjalan berisi nama teknologi (tag yang dikelola di /admin/tags).
 * Komponen SERVER; geraknya CSS murni (lihat `.marquee-track` di globals.css).
 *
 * Daftar ditulis dua kali agar putarannya mulus; salinan kedua disembunyikan
 * dari pembaca layar. Berhenti saat disentuh kursor atau lewat tombol jeda
 * (bisa dipakai keyboard), dan berubah menjadi daftar diam yang terbungkus
 * bila pengguna meminta gerak dikurangi.
 *
 * Pita krem dimiringkan sedikit (−2°) dan dipasang di dasar hero, jadi latar
 * bara hero terlihat di atas dan di bawahnya. Pita dibuat lebih lebar dari
 * layar supaya ujungnya terpotong tepi hero, bukan memperlihatkan sudut.
 */
export function StackMarquee({ names }: { names: string[] }) {
  if (names.length === 0) return null;

  const row = (copy: boolean) => (
    <ul
      aria-hidden={copy || undefined}
      className={
        copy
          ? "marquee-copy flex shrink-0 items-center"
          : "flex shrink-0 flex-wrap items-center motion-safe:flex-nowrap"
      }
    >
      {names.map((name) => (
        <Fragment key={name}>
          <li className="px-5 py-2 text-[clamp(1.75rem,3.4vw,3rem)] leading-none font-semibold tracking-[-0.04em] whitespace-nowrap md:px-8">
            {name}
          </li>
          <li aria-hidden="true" className="bg-ember size-2.5 rounded-full" />
        </Fragment>
      ))}
    </ul>
  );

  return (
    <section
      aria-label="Technologies I work with"
      className="marquee bg-cream text-ink relative -mx-[6vw] -rotate-2 overflow-hidden py-6 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)] md:py-8"
    >
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
      {/* Tepi memudar: nama muncul dan hilang, bukan terpotong keras. */}
      <div
        aria-hidden="true"
        className="from-cream pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r to-transparent md:w-40"
      />
      <div
        aria-hidden="true"
        className="from-cream pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l to-transparent md:w-40"
      />
      <MarqueePause />
    </section>
  );
}

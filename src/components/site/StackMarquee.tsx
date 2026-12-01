import { Fragment } from "react";

/**
 * Pita berjalan berisi nama teknologi (tag yang dikelola di /admin/tags).
 * Komponen SERVER; geraknya CSS murni (lihat `.marquee-track` di globals.css).
 *
 * Daftar ditulis dua kali agar putarannya mulus; salinan kedua disembunyikan
 * dari pembaca layar. Berhenti saat disentuh kursor, dan berubah menjadi
 * daftar diam yang terbungkus bila pengguna meminta gerak dikurangi.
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
      className="marquee bg-cream text-ink border-ink/10 relative overflow-hidden border-b py-8 md:py-10"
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
    </section>
  );
}

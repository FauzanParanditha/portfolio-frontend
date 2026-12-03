import { ArrowRight } from "lucide-react";
import Link from "next/link";

/**
 * Ajakan penutup halaman (indeks dan detail proyek): pita tinta dengan judul
 * besar dan satu tombol berkontras tinggi. Komponen SERVER.
 */
export function CtaBand({
  title,
  body,
  href,
  label,
}: {
  title: string;
  body: string;
  href: string;
  label: string;
}) {
  return (
    <section
      aria-labelledby="cta-title"
      className="band-ink ember-glow ember-reda grain relative overflow-hidden py-32 md:py-44"
    >
      <div className="mx-auto flex w-full max-w-[1400px] flex-col items-start gap-10 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-14">
        <div className="max-w-4xl">
          <h2
            id="cta-title"
            className="text-cream text-[clamp(2.75rem,6vw,6rem)] leading-[0.92] font-semibold tracking-[-0.05em] text-balance"
          >
            {title}
          </h2>
          <p className="text-cream/75 mt-6 max-w-xl text-lg leading-relaxed md:text-xl">
            {body}
          </p>
        </div>
        <Link
          href={href}
          className="bg-ember text-ink hover:bg-ember-hot group focus-visible:outline-ember inline-flex min-h-14 shrink-0 items-center gap-2 rounded-full px-8 text-lg font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          {label}
          <ArrowRight
            aria-hidden="true"
            className="size-5 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
          />
        </Link>
      </div>
    </section>
  );
}

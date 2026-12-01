import { SiteShell } from "@/components/site/SiteShell";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

/**
 * 404 situs: kerangka publik yang sama (navigasi, footer), dengan angka besar
 * dari cahaya bara dan dua jalan keluar.
 */
export default function NotFound() {
  return (
    <SiteShell>
      <section
        aria-labelledby="notfound-title"
        className="band-ink ember-glow grain relative flex min-h-[92svh] items-end overflow-hidden"
      >
        <div className="mx-auto grid w-full max-w-[1400px] gap-10 px-5 pt-36 pb-20 sm:px-8 md:pb-28 lg:grid-cols-12 lg:items-end lg:px-14">
          <p
            aria-hidden="true"
            className="from-peach via-ember-hot to-ember bg-gradient-to-b bg-clip-text text-[clamp(8rem,28vw,24rem)] leading-[0.8] font-semibold tracking-[-0.07em] text-transparent select-none lg:col-span-7"
          >
            404
          </p>
          <div className="lg:col-span-5 lg:pb-6">
            <p className="text-dust font-mono text-xs tracking-[0.18em] uppercase">
              Error 404
            </p>
            <h1
              id="notfound-title"
              className="text-cream mt-4 text-[clamp(2.5rem,4.5vw,4rem)] leading-[0.95] font-semibold tracking-[-0.045em]"
            >
              Page not found
            </h1>
            <p className="text-cream/75 mt-6 max-w-md text-lg leading-relaxed">
              The address may be mistyped, or the page has moved.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/"
                className="bg-cream text-ink hover:bg-peach focus-visible:outline-ember inline-flex min-h-13 items-center justify-center rounded-full px-7 font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Back to home
              </Link>
              <Link
                href="/projects"
                className="border-cream/20 text-cream hover:border-cream/50 focus-visible:outline-ember group inline-flex min-h-13 items-center justify-center gap-2 rounded-full border px-7 font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Browse projects
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

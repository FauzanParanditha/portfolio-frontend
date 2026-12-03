import { Footer } from "@/components/Footer";
import { SiteNav } from "@/components/site/SiteNav";
import type { ReactNode } from "react";

/**
 * Kerangka semua halaman publik: kelas `.site` (palet "ember" dan huruf
 * Outfit, lihat globals.css), tautan lompat, bilah navigasi mengambang, isi,
 * dan footer.
 *
 * Komponen SERVER. Satu-satunya bagian klien adalah tombol menu di SiteNav.
 *
 * `overflow-x-clip` (bukan `hidden`) di pembungkus: elemen yang digeser
 * animasi (pita berjalan, kartu yang membesar) tidak pernah memunculkan gulir
 * menyamping, dan `position: sticky` di dalamnya tetap bekerja — `hidden`
 * akan menjadikan pembungkus ini wadah gulir dan mematikan sticky.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="site flex min-h-dvh w-full max-w-full flex-col overflow-x-clip">
      <a
        href="#isi"
        className="bg-ember text-ink sr-only rounded-full px-5 py-3 font-medium focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:outline-2 focus:outline-offset-2 focus:outline-current"
      >
        Skip to content
      </a>
      <SiteNav />
      <main id="isi" tabIndex={-1} className="flex-1 outline-hidden">
        {children}
      </main>
      <Footer />
    </div>
  );
}

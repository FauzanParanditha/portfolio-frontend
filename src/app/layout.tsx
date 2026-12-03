import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import { getSiteUrl } from "@/lib/siteUrl";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";
import Providers from "./Providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Huruf tampilan halaman publik (kelas `.site`, lihat globals.css). Satu
// berkas variabel; area kerja tetap memakai Geist.
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const siteUrl = getSiteUrl();

// Deskripsi ringkas dipakai ulang di beberapa channel (meta, OG, Twitter).
const siteDescription =
  "Portofolio Fauzan Paranditha — fullstack programmer yang membangun aplikasi web andal dengan arsitektur bersih, performa kuat, dan dampak nyata.";

export const metadata: Metadata = {
  // metadataBase membuat semua URL relatif (canonical, OG image) menjadi absolut.
  metadataBase: new URL(siteUrl),
  title: {
    default: "Paranditha — Fullstack Programmer",
    template: "%s — Paranditha",
  },
  description: siteDescription,
  keywords: [
    "Fauzan Paranditha",
    "Paranditha",
    "Fullstack Programmer",
    "Fullstack Developer",
    "Web Developer",
    "Go",
    "Golang",
    "Next.js",
    "React",
    "TypeScript",
    "Portofolio",
    "Portfolio",
  ],
  authors: [{ name: "Fauzan Paranditha", url: siteUrl }],
  creator: "Fauzan Paranditha",
  publisher: "Fauzan Paranditha",
  // SENGAJA tanpa `alternates.canonical` di sini. Metadata root layout
  // diwarisi setiap halaman, jadi canonical bawaan "/" membuat halaman mana
  // pun yang lupa menyetelnya mengaku duplikat beranda — itu yang terjadi
  // pada /projects. Tiap halaman publik menyetel canonical-nya sendiri
  // (dijaga test di routes.test.ts); tanpa canonical lebih baik daripada
  // canonical yang salah.
  openGraph: {
    type: "website",
    siteName: "Paranditha",
    locale: "id_ID",
    url: siteUrl,
    title: "Paranditha — Fullstack Programmer",
    description: siteDescription,
    // Next otomatis mengambil src/app/opengraph-image.tsx; daftar eksplisit di
    // sini menjadikannya default OG image bila halaman anak tidak menyetel sendiri.
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Paranditha — Fullstack Programmer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Paranditha — Fullstack Programmer",
    description: siteDescription,
    creator: "@paranditha",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning HANYA untuk atribut <html> itu sendiri, bukan
    // isinya. Skrip inline di <head> menyetel `data-theme` pada <html>
    // sebelum React hidrasi, sehingga atribut di klien memang sengaja berbeda
    // dari yang dirender server. Cakupannya satu tingkat, jadi ketidakcocokan
    // sungguhan di dalam pohon tetap dilaporkan.
    // Kelas variabel next/font dipasang di <html>, bukan <body>: token
    // `@theme` di globals.css (`--font-sans`, `--font-mono`, `--font-display`)
    // dihitung di :root, jadi variabel yang dirujuknya harus sudah ada di
    // sana. Di <body> ia tidak terlihat dari :root dan semua teks jatuh ke
    // huruf sistem.
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* `data-theme`: tema terang/gelap area kerja (/admin, /auth),
            dipasang SEBELUM paint supaya pengguna tema terang tidak melihat
            halaman gelap dulu. Hanya dipasang di jalur itu.

            Sengaja <script> inline biasa, bukan <Script beforeInteractive>:
            di App Router yang terakhir hanya mengantre ke `self.__next_s` dan
            baru dijalankan saat runtime Next menyala — SETELAH paint pertama.
            Skrip inline di <head> dijalankan parser sebelum <body> digambar.
            Root layout tidak dirender ulang di klien, jadi skrip ini tidak
            pernah disisipkan React (yang tidak akan mengeksekusinya). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

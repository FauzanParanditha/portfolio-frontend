import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getSiteUrl } from "@/lib/siteUrl";
import { INTRO_SESSION_SCRIPT } from "@/lib/intro";
import { THEME_SCRIPT } from "@/lib/theme";
import { TOUR_MODE_SCRIPT } from "@/lib/tour/mode";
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
    // isinya. Dibutuhkan karena skrip inline di <head> menyetel atribut
    // pada <html> sebelum React hidrasi — `data-tour-mode`,
    // `data-intro="seen"`, dan `data-theme` — sehingga atribut di klien memang sengaja berbeda
    // dari yang dirender server. Ini pola yang sama dipakai skrip anti-kedip
    // tema. Cakupannya satu tingkat, jadi ketidakcocokan sungguhan di dalam
    // pohon tetap dilaporkan.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Tiga atribut dipasang pada <html> SEBELUM paint:
            - `data-tour-mode`: pilihan tampilan beranda (3D / ringkas), supaya
              halaman tidak tampil di tata letak bawaan lalu melompat;
            - `data-intro="seen"`: intro pembuka sudah tampil di sesi ini,
              supaya kunjungan berikutnya langsung melihat isi;
            - `data-theme`: tema terang/gelap area kerja (/admin, /auth),
              supaya pengguna tema terang tidak melihat halaman gelap dulu.
              Hanya dipasang di jalur itu — halaman publik tetap gelap.

            Sengaja <script> inline biasa, bukan <Script beforeInteractive>:
            di App Router yang terakhir hanya mengantre ke `self.__next_s` dan
            baru dijalankan saat runtime Next menyala — SETELAH paint pertama
            (terukur: CLS 0,146 di desktop dengan pilihan "simple"; untuk intro
            berarti layar pembuka sempat berkedip di kunjungan kedua). Skrip
            inline di <head> dijalankan parser sebelum <body> digambar.
            Beberapa byte, sinkron. Atributnya terpasang di semua halaman,
            tetapi CSS yang membacanya berlingkup `.tour` dan `.intro-overlay`.
            Root layout tidak dirender ulang di klien, jadi skrip ini tidak
            pernah disisipkan React (yang tidak akan mengeksekusinya). */}
        <script dangerouslySetInnerHTML={{ __html: TOUR_MODE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_SESSION_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

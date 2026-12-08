import type { NextConfig } from "next";

import { imageRemotePatterns } from "./src/lib/imageHosts";

// Security headers (hardening) yang diterapkan ke semua route.
// Catatan: sengaja TIDAK memasang CSP script-src ketat agar tidak memecah
// runtime Next.js/Turbopack (inline/eval script internal).
const securityHeaders = [
  // Paksa browser selalu memakai HTTPS. Dimulai pendek (1 hari) dan tanpa
  // includeSubDomains/preload: HSTS di-cache browser sepanjang max-age, jadi
  // salah setel sulit ditarik. Setelah terbukti aman di produksi, naikkan ke
  // 31536000 (1 tahun). includeSubDomains hanya bila SEMUA subdomain sudah
  // HTTPS. Browser mengabaikan header ini lewat HTTP biasa (mis. dev lokal).
  { key: "Strict-Transport-Security", value: "max-age=86400" },
  // CSP dasar tanpa script-src/style-src (lihat catatan di atas): hanya
  // direktif yang tidak bergantung pada runtime Next.js.
  // - frame-ancestors: pengganti modern X-Frame-Options (anti-clickjacking)
  // - base-uri: cegah <base> sisipan membelokkan URL relatif
  // - object-src: tidak ada <object>/<embed>/plugin
  // - form-action: form hanya boleh mengirim ke origin sendiri
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  // Anti-clickjacking untuk browser lama — penting untuk /admin
  { key: "X-Frame-Options", value: "DENY" },
  // Cegah MIME sniffing
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Batasi kebocoran referrer lintas origin
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Matikan fitur browser sensitif yang tidak dipakai
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  // Hanya image Docker yang memakai keluaran standalone (deploy/Dockerfile
  // menyetel NEXT_OUTPUT). `pnpm build` + `pnpm start` biasa tidak berubah:
  // `next start` tidak mendukung keluaran standalone.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  images: {
    // Daftar host dipusatkan di src/lib/imageHosts.ts supaya izin di sini dan
    // keputusan `unoptimized` di komponen tidak pernah melenceng — kalau
    // melenceng, next/image melempar saat render, bukan saat build.
    remotePatterns: imageRemotePatterns(),
  },
  async redirects() {
    return [
      // /tour adalah alamat pratinjau tur sebelum menjadi beranda. Sementara
      // (307), bukan permanen: alamat itu tidak pernah diindeks atau
      // ditautkan, jadi tidak ada sinyal mesin pencari yang perlu dipindahkan,
      // dan redirect permanen di-cache browser tanpa batas waktu.
      { source: "/tour", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;

// Origin pembanding yang pasti bukan milik siapa pun (TLD `.invalid`, RFC 2606).
const ASAL_UJI = "https://internal.invalid";

/**
 * Guard anti open-redirect untuk nilai `?redirect`.
 *
 * Hanya menerima path internal yang aman: harus diawali TEPAT satu `/`
 * (bukan `//` atau `/\` yang bisa diartikan protocol-relative URL), dan
 * TIDAK boleh mengandung skema (`://`), backslash (`\`), maupun karakter
 * kontrol atau spasi.
 *
 * Karakter kontrol ditolak karena parser URL peramban MEMBUANG tab, CR, dan
 * LF: `/\t/evil.example` lolos pemeriksaan "karakter kedua bukan `/`", lalu
 * dibaca peramban sebagai `//evil.example` — alamat di domain lain.
 *
 * Pemeriksaan terakhir menyerahkan penilaian ke parser URL itu sendiri:
 * apa pun bentuknya, hasil akhirnya harus tetap berada di origin yang sama.
 *
 * Bila nilai tidak valid, kembalikan `fallback` (default `/admin`) sehingga
 * penyerang tidak bisa mengarahkan user ke domain luar via parameter redirect.
 */
export function sanitizeInternalPath(
  value: string | null | undefined,
  fallback = "/admin",
): string {
  if (!value) return fallback;

  // Wajib diawali satu slash, dan karakter kedua bukan `/` atau `\`
  // (menutup celah `//evil.com` dan `/\evil.com`).
  if (value[0] !== "/" || value[1] === "/" || value[1] === "\\") {
    return fallback;
  }

  // Tolak skema absolut (`http://`, `javascript:` via `://`) dan backslash.
  if (value.includes("://") || value.includes("\\")) {
    return fallback;
  }

  // Tolak karakter kontrol dan spasi (U+0000–U+0020, U+007F).
  if (/[\u0000- \u007f]/.test(value)) {
    return fallback;
  }

  // Putusan akhir oleh parser URL: harus tetap di origin yang sama.
  try {
    if (new URL(value, ASAL_UJI).origin !== ASAL_UJI) return fallback;
  } catch {
    return fallback;
  }

  return value;
}

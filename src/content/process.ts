/**
 * Isi bagian "How I build" di beranda.
 *
 * Setiap kalimat di sini harus bisa diperiksa di repo publik backend situs ini
 * (github.com/FauzanParanditha/go-portfolio-backend). `sources` mencatat
 * berkasnya — bukan untuk ditampilkan, tetapi supaya siapa pun yang mengubah
 * teks ini tahu apa yang harus tetap benar. Bila backend berubah, perbarui
 * teksnya, jangan biarkan melenceng.
 *
 * Ditulis sebagai cara kerja yang TERLIHAT di repo itu, bukan janji untuk
 * semua proyek — dan dalam BAHASA MANFAAT untuk pengunjung umum dan calon
 * klien. Istilah teknis (nama berkas, alat, perintah) hanya boleh muncul di
 * kartu bukti (ProcessVisual) dan di label kecil, bukan di paragraf.
 */

export const BACKEND_REPO_URL =
  "https://github.com/FauzanParanditha/go-portfolio-backend";

export type ProcessVisualKind = "schema" | "contract" | "guard" | "ship";

/**
 * Pembuka bagian. Sumber: profile.ts (5+ tahun, Go dan TypeScript), dan
 * keempat langkah di bawah (masing-masing dengan sumbernya).
 */
export const PROCESS_INTRO =
  "I build web applications that keep working as they grow: the data is planned first, every part agrees on how it talks, every protected page is tested, and every release can be rolled back quickly. Here is how that looks in the backend behind this very site.";

/** Baris meta kecil di pembuka: hanya fakta dari profil. */
export const PROCESS_META = ["5+ years", "Go", "TypeScript"];

export interface ProcessStep {
  /** Label pendek bergaya `[ MODEL ]` (penanda, boleh teknis). */
  label: string;
  title: string;
  body: string;
  deliverables: string[];
  visual: ProcessVisualKind;
  /** Berkas di repo backend yang menjadi sumber faktanya. */
  sources: string[];
}

export const PROCESS_STEPS: ProcessStep[] = [
  {
    label: "Model",
    title: "Get the data right first",
    // Fakta: skema dalam migrasi SQL bernomor (Atlas), riwayatnya dikunci
    // checksum atlas.sum, dan setiap migrasi wajib aditif (rollback rilis
    // tidak membatalkan migrasi); GORM tanpa AutoMigrate.
    body: "The database is planned before the screens. Every change to it is a numbered, reviewable step that only adds, so the data already there stays safe.",
    deliverables: [
      "Versioned migrations",
      "Checksummed history",
      "Add-only changes",
    ],
    visual: "schema",
    sources: [
      "CLAUDE.md (Database migrations, Deploy: migrasi aditif)",
      "migrations/*.sql, migrations/atlas.sum",
      "deploy/atlas.hcl",
      "update.sh (--rollback tidak membatalkan migrasi)",
    ],
  },
  {
    label: "Contract",
    title: "Agree before building",
    // Fakta: docs/API-CONTRACT.md dipakai bersama BE/FE, perubahan diusulkan
    // lewat catatan dulu; envelope {data}/{error, code} seragam; Swagger
    // dihasilkan dari anotasi handler.
    body: "Front end and back end follow one written agreement, so neither side has to guess. Every answer and every error comes back in the same predictable shape.",
    deliverables: [
      "Shared API contract",
      "Consistent responses",
      "Clear error codes",
      "Generated API docs",
    ],
    visual: "contract",
    sources: [
      "docs/API-CONTRACT.md",
      "docs/NOTES-FOR-FRONTEND.md",
      "internal/http/error_handler.go",
      "internal/http/handlers/project_handler.go (@Router)",
      "Makefile (swagger)",
    ],
  },
  {
    label: "Build & test",
    title: "Every door locked and tested",
    // Fakta: setiap grup /admin memakai AuthJWT + RequireRole("admin");
    // router_penjaga_test memanggil setiap route (tanpa kredensial → 401,
    // bukan admin → 403); query lewat repository yang berparameter; CI
    // menjalankan test dan gerbang rilis (vet, gofmt, pindai rahasia,
    // govulncheck) di setiap push dan pull request ke master.
    body: "Every admin page sits behind a login and an admin check, and an automated test knocks on every door to prove it. Tests and security checks run on every change.",
    deliverables: [
      "Admin-only pages",
      "Automated tests",
      "Safe database queries",
      "Security checks",
    ],
    visual: "guard",
    sources: [
      "CLAUDE.md (Architecture, Security invariants)",
      "internal/http/router.go",
      "internal/http/router_penjaga_test.go",
      "internal/http/middleware/require_role_test.go",
      "internal/repository/project_repository.go",
      ".github/workflows/ci.yml (push + pull request ke master)",
      "tools/periksa.sh",
    ],
  },
  {
    label: "Ship",
    title: "Ship safely, roll back fast",
    // Fakta: image.yml membangun dan memindai setiap lapis sebelum
    // diterbitkan; update.sh mencadangkan database sebelum migrasi, menunggu
    // healthy dan menyalakan versi lama bila gagal; `update.sh --rollback`
    // satu perintah (tidak membatalkan migrasi — cadangannya bisa
    // dipulihkan dengan backup.sh).
    body: "Each release is scanned before it is published, and the database is backed up before an update. If the new version is not healthy, the old one keeps running; going back is one command.",
    deliverables: [
      "Scanned releases",
      "Backup before every update",
      "Health-checked switch-over",
      "Rollback in one command",
    ],
    visual: "ship",
    sources: [
      ".github/workflows/image.yml",
      "tools/periksa-image.sh",
      "deploy/Dockerfile (healthcheck)",
      "update.sh (cadangan sebelum migrasi, tunggu healthy, --rollback)",
      "backup.sh (--pulihkan)",
    ],
  },
];

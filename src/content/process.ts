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
 * semua proyek.
 */

export const BACKEND_REPO_URL =
  "https://github.com/FauzanParanditha/go-portfolio-backend";

export type ProcessVisualKind = "schema" | "contract" | "guard" | "ship";

export interface ProcessStep {
  /** Label pendek bergaya `[ MODEL ]`. */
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
    title: "Model the data first",
    body: "The schema lives in versioned SQL migrations run by Atlas and pinned by atlas.sum. Each one is additive, because rolling back a release never undoes a migration. GORM is only the query layer: nothing is created by AutoMigrate.",
    deliverables: [
      "Versioned SQL migrations",
      "atlas.sum checksum",
      "Additive changes only",
      "UUID primary keys",
    ],
    visual: "schema",
    sources: [
      "CLAUDE.md (Database migrations, Deploy)",
      "migrations/*.sql, migrations/atlas.sum",
      "deploy/atlas.hcl",
      "update.sh (--rollback tidak membatalkan migrasi)",
    ],
  },
  {
    label: "Contract",
    title: "Write the contract down",
    body: "Backend and frontend share one API contract, and changes are proposed in notes before it is edited. Every success comes back as { data }, every failure as { error } with a stable code and a requestId, and Swagger is generated from handler annotations.",
    deliverables: [
      "docs/API-CONTRACT.md",
      "{ data } / { error } envelope",
      "Stable error codes",
      "Swagger from annotations",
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
    title: "Build in layers, guard every route",
    body: 'Handlers parse and validate; repositories own every query, always parameterised. Each /admin group chains AuthJWT and RequireRole("admin"), and a guard test calls every route of the real router to prove it, without a database. CI runs go test -race and the release gate: vet, gofmt, a secret scan and govulncheck.',
    deliverables: [
      "Handler → repository",
      "Parameterised queries",
      "Route guard test",
      "go test -race",
      "make periksa",
    ],
    visual: "guard",
    sources: [
      "CLAUDE.md (Architecture, Security invariants)",
      "internal/http/router.go",
      "internal/http/router_penjaga_test.go",
      "internal/http/middleware/require_role_test.go",
      "internal/repository/project_repository.go",
      ".github/workflows/ci.yml",
      "tools/periksa.sh",
    ],
  },
  {
    label: "Ship",
    title: "Ship an image you can roll back",
    body: "Every push to master builds the image in GitHub Actions, scans every layer, and only then pushes it to GHCR tagged with the commit SHA. The runtime is distroless with its own healthcheck binary. update.sh backs up the database before migrating and keeps the old version running if the new one is not healthy.",
    deliverables: [
      "Image per commit SHA",
      "Every layer scanned",
      "Distroless + healthcheck",
      "Backup before migrate",
      "update.sh --rollback",
    ],
    visual: "ship",
    sources: [
      ".github/workflows/image.yml",
      "tools/periksa-image.sh",
      "deploy/Dockerfile",
      "update.sh",
      "backup.sh",
    ],
  },
];

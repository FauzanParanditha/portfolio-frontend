# CLAUDE.md

Panduan untuk Claude Code saat bekerja di repo ini. Dibaca otomatis setiap sesi.

## Ringkasan Project

Frontend portfolio pribadi berbasis **Next.js 16 (App Router) + React 19 + TypeScript**.
Terdiri dari dua area:

- **Public** — halaman portfolio yang dilihat pengunjung (`/`, `/projects`, `/projects/[slug]`).
- **Admin** — dashboard CMS untuk mengelola konten (`/admin/*`), dilindungi auth JWT via **HttpOnly cookie** (`access_token`).

Backend terpisah (REST API), diakses lewat `NEXT_PUBLIC_API_URL`.

## Perintah

| Perintah | Kegunaan |
|----------|----------|
| `pnpm dev` | Dev server (Turbopack) di http://localhost:3000 |
| `pnpm build` | Production build |
| `pnpm start` | Jalankan hasil build |
| `pnpm lint` | ESLint |
| `pnpm test` | Semua test (Vitest); satu berkas: `pnpm exec vitest run <path>` |
| `pnpm cek` | Pemeriksaan statis: `tsc --noEmit` + ESLint |
| `pnpm periksa` | Gerbang rilis (`tools/periksa.sh`): statis, build, pola berbahaya, rahasia di bundel, test proxy, audit. CI menjalankan skrip yang sama |
| `pnpm audit` | Cek vulnerability dependensi |

Package manager: **pnpm** (ada `pnpm-lock.yaml` dan `pnpm-workspace.yaml`). Jangan pakai npm/yarn.

## Environment

- Konfigurasi via `.env.local` (gitignored, tidak di-commit).
- Variabel: `NEXT_PUBLIC_API_URL` (mis. `http://localhost:8080/api/v1`).
- ⚠️ **`NEXT_PUBLIC_API_URL` sudah termasuk prefix `/api/v1`**. Jadi path request di axios client **tidak boleh** mengulang prefix itu — pakai `/auth/refresh`, bukan `/v1/auth/refresh`.

- Fetch **di sisi server** (isi halaman, sitemap) memakai `serverApiBase()` (`src/lib/server/apiBase.ts`): `API_INTERNAL_URL` (runtime) didahulukan, baru `NEXT_PUBLIC_API_URL`. Jangan membaca `NEXT_PUBLIC_API_URL` langsung di kode server.

## Deploy & skrip operasional

Produksi berjalan sebagai image Docker di bawah Docker Compose (`deploy/Dockerfile`, `deploy/docker-compose.yml`, `deploy/env.example`), dikendalikan `install.sh`, `update.sh`, `status.sh` di akar repo. Lihat `docs/PEMELIHARAAN.md`.

- `deploy/lib-dasar.sh` adalah **salinan apa adanya** dari skill project-standard — jangan disunting di sini; fungsi khusus proyek di `deploy/lib.sh`.
- Image dibangun GitHub Actions (`.github/workflows/image.yml`) tiap push ke `master`, dipindai `tools/periksa-image.sh` (semua lapisan — repo dan package-nya publik), diuji nyala, lalu diterbitkan ke `ghcr.io` bertanda SHA commit. `update.sh` menarik image commit yang ter-checkout. Frontend TIDAK dibangun di server (1–2 GB memori); `--bangun-lokal` ditolak di bawah 2 GB memori tersedia.
- `NEXT_PUBLIC_*` disisipkan saat build dan berasal dari **variabel repo GitHub**. Env baru harus ditambahkan di: `ARG`/`ENV` di `deploy/Dockerfile`, `build.args` di `deploy/docker-compose.yml`, `env` + `build-args` di `.github/workflows/image.yml`, `deploy/env.example`, **dan** `KUNCI_BUILD` di `deploy/lib.sh`. Jangan pernah menaruh rahasia di `NEXT_PUBLIC_*`.
- `output: "standalone"` hanya aktif saat `NEXT_OUTPUT=standalone` (di Dockerfile); `pnpm build` + `pnpm start` biasa tidak berubah.
- Kontainer berjalan dengan akar hanya-baca; yang boleh ditulisi hanya tmpfs di compose (`.next/cache`, `.next/server/route-cache`).
- Skrip diuji di VM Linux lokal (pasang, pasang ulang, update, versi rusak, rollback, stop/start). Ulangi pengujian semacam itu setelah mengubahnya; mereka berjalan sebagai root di server.

## Arsitektur & Konvensi

Alias import: `@/` → `src/`.

```
src/
  app/                  # Routes (App Router). not-found.tsx untuk 404 (BUKAN 404.tsx).
    admin/              # Area admin (layout + provider + halaman)
    auth/login/         # Halaman login
    projects/           # Indeks proyek (heliks menempel) + [slug]/ detail proyek
    playground/         # Tur 3D ruang server (satu-satunya halaman dengan three.js)
  context/              # AdminAuthContext (state auth admin)
  components/
    ui/                 # Primitives (Radix + CVA + Tailwind), pola shadcn/ui
    admin/              # Komponen khusus admin (Sidebar, TopBar, dll)
    site/               # Halaman publik bergaya Ember (hero, carousel, How I build, dst.)
    beauty/             # Komponen animasi/dekoratif
  hooks/                # Custom hooks, mayoritas berbasis SWR
  lib/
    axios/              # adminClient & publicClient (instance axios)
    fetcher/            # Fetcher SWR (bungkus axios client)
    mapper/             # Konversi bentuk data UI <-> payload API
    handleAxiosError.ts # Handler error axios terpusat (toast)
    utils.ts            # cn() — gabung className (clsx + tailwind-merge)
  schema/               # Skema validasi Zod (mis. loginSchema)
  types/                # Tipe domain & tipe response API
  utils/var.ts          # Konstanta (nama cookie token, dll)
```

### Data fetching
- **SWR** untuk semua data fetching. Hook tipikal mengembalikan `{ data, isLoading, error, mutate }` plus aksi CRUD (`createOne`/`updateOne`/`deleteOne`) yang memanggil `mutate()` setelah sukses. Lihat [src/hooks/use-admin-projects.ts](src/hooks/use-admin-projects.ts) sebagai pola acuan.
- Endpoint **admin** → selalu lewat `adminClient` ([src/lib/axios/admin.ts](src/lib/axios/admin.ts)) (`withCredentials: true` → cookie `access_token` dikirim otomatis + auto-refresh saat 401).
- Endpoint **public** → lewat `publicClient` ([src/lib/axios/public.ts](src/lib/axios/public.ts)) (tanpa token; login mengirim `withCredentials` per-request agar `Set-Cookie` diterima).
- Bentuk response API **seragam** (unified envelope, dikonfirmasi backend 2026-06): semua sukses = `{ data: <payload> }`, list menambah `{ data: [...], meta: {...} }` dengan `meta.totalPages`. **Termasuk `login` & `/me`** (token di `res.data.data.token`, user di `res.data.data`).

### Auth (admin) — cookie-based (HttpOnly)
Auth memakai **cookie HttpOnly `access_token`** yang di-set backend. Karena HttpOnly, **JS tidak bisa & tidak boleh membaca/menulis token**. Browser mengirim cookie otomatis lewat `withCredentials: true`. **Jangan** simpan/lampirkan token via JS (tidak ada `js-cookie`/`cookies-next` untuk access token, tidak ada `Authorization: Bearer` manual).
- **Login**: `POST /auth/login` (dengan credentials) → backend men-set cookie `access_token` (HttpOnly, Path=/, SameSite=Lax, Secure di prod). Body memang berisi `{ data: { token, tokenType, expiresIn } }` tapi **diabaikan** (token tidak disimpan). Status auth ditentukan dengan memanggil `GET /me`.
- **Restore sesi** (saat load): `GET /me` (cookie dikirim otomatis). Sukses → user diisi ke state React (in-memory); `401` → tidak terautentikasi.
- **Refresh saat 401**: `adminClient` memanggil `POST /auth/refresh` **sekali** (cookie dikirim otomatis, tanpa header manual; backend merotasi cookie). Sukses → ulangi request asli. Gagal → `POST /auth/logout` (best-effort), lalu muat-ulang penuh ke `/auth/login?redirect=<halaman asal>`.
- **Logout**: `POST /auth/logout` (dengan credentials) agar backend menghapus cookie → muat-ulang penuh ke `/auth/login` (itu yang membuang state; `user` tidak dikosongkan lebih dulu supaya layout tidak ikut mengalihkan). **Jangan** coba hapus cookie via JS (HttpOnly).
- User object disimpan di **React state/context (in-memory)** — hanya token yang pindah ke cookie HttpOnly.
- Proteksi route admin di sisi klien ada di [src/app/admin/layout.tsx](src/app/admin/layout.tsx) (plus gerbang cookie di `src/proxy.ts`): menunggu pengecekan sesi (`loading`), mengalihkan ke `/auth/login?redirect=…` bila tanpa sesi, dan menampilkan "Can't reach the server" + coba lagi bila sesi tidak bisa diperiksa (`unreachable`) — jangan mengalihkan pada keadaan itu. Ini hanya menyembunyikan UI — keamanan nyata wajib ditegakkan backend.

### UI / Styling
- **Tailwind CSS v4** + `cn()` dari [src/lib/utils.ts](src/lib/utils.ts) untuk menggabung class.
  Konfigurasi memakai pendekatan CSS-first v4: **tidak ada `tailwind.config.js`** — tema, plugin,
  dan utility kustom didefinisikan langsung di [src/app/globals.css](src/app/globals.css) lewat
  `@theme`, `@plugin`, `@utility`, dan `@custom-variant`.
- Komponen `ui/` mengikuti pola **shadcn/ui** (Radix + class-variance-authority). Saat butuh primitive baru, ikuti gaya file yang sudah ada.
- Ikon: `lucide-react`. Animasi: `framer-motion`. Toast/notif: `sonner` + hook `use-toast`.
  lucide-react v1 **tidak lagi memuat ikon brand**; GitHub & LinkedIn disediakan lokal di
  [src/components/icons/BrandIcons.tsx](src/components/icons/BrandIcons.tsx).
- Menu sidebar admin: tambah/ubah hanya di [src/components/admin/sidebar.config.ts](src/components/admin/sidebar.config.ts).
- **Area admin dan `/auth/*` memakai token tema** (`bg-background`, `bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`, `outline-ring`) dan punya tiga tema: terang, gelap, ikut sistem ([src/lib/theme.ts](src/lib/theme.ts), token di `globals.css`; halaman publik memakai pilihan yang sama dengan atribut sendiri — lihat butir berikut). Jangan menulis warna langsung (`bg-white`, `text-black`, `text-zinc-400`, `outline-white`): warna itu tidak ikut berganti tema — `src/app/theme-tokens.test.ts` menolaknya. Varian `light:` untuk gaya khusus tema terang, `app:` untuk gaya yang hanya berlaku di area kerja (lihat README, bagian Tema).
- **Halaman publik** (`/`, `/projects`, detail, 404) punya satu tampilan sendiri, "Ember": krem & bara, huruf Outfit, dibungkus `.site` ([src/components/site/SiteShell.tsx](src/components/site/SiteShell.tsx)) yang menimpa token hanya untuk isinya. Komponennya di `src/components/site/`, logika gerak murni (dan teruji) di `src/lib/` (`carousel.ts`, `helix.ts`, `processMotion.ts`, `finder.ts`).
  - **Gerak digerakkan posisi gulir, tanpa pustaka dan tanpa membajak gulir**: kemajuan dihitung dari posisi gulir, diberi jeda (`plateau`) dan dihaluskan per rAF (`lerpFactor`), lalu ditulis langsung ke DOM — React dirender ulang hanya saat item aktif berganti. Animasikan hanya `transform`/`opacity`; jangan `filter: blur` per bingkai atau lapisan selebar layar yang digeser.
  - Setiap tampilan bergerak punya **fallback** untuk `< lg` dan `prefers-reduced-motion` (dipilih lewat kelas CSS `lg:motion-safe:*`, bukan JS, supaya tidak ada lompatan saat hidrasi).
  - **Carousel "Selected work"** memakai WebGL tulisan sendiri ([src/components/site/CarouselCanvas.tsx](src/components/site/CarouselCanvas.tsx), dimuat `next/dynamic` tanpa SSR). **Jangan** menambah three.js/@react-three ke halaman publik — itu khusus `/playground`.
  - **Tema terang/gelap situs**: pilihan yang sama dengan area kerja, dipasang sebagai `<html data-site-theme>` (bukan `data-theme`, supaya varian `app:` tidak menyala). Versi gelap menimpa token palet menurut **perannya** (`cream` = permukaan, `ink` = teks paling kontras, `stone` = teks sekunder, `clay` = teks oranye), jadi komponen tidak butuh varian `dark:`. Di tema terang, pita tinta (`.band-ink`: hero, How I build, kontak, footer) ikut menjadi krem — token di dalamnya dibalik dengan cara yang sama, termasuk `white`, jadi `bg-white/10` menjadi bayangan gelap tipis. Yang warnanya tetap di kedua tema memakai `.site-fixed` (sampul proyek, pil navigasi, kartu asisten dan kartu formulir kontak). Latar bergradasi ditulis sebagai kelas CSS per tema (`.ember-glow`, `.process-glow`), bukan `style` inline; lapisan teratasnya memudarkan tepi bawah ke warna bagian berikutnya supaya sambungan antarbagian tidak terpotong lurus. Tombol tema di pil navigasi berganti terang ↔ gelap dengan satu klik; tampilan baru dibuka sebagai lingkaran dari titik klik lewat View Transitions ([src/lib/themeTransition.ts](src/lib/themeTransition.ts)). `/playground` tidak bertema.
  - **Bagian kontak** dibuka dengan kartu "Ask my assistant" ([src/components/contact/AssistantCard.tsx](src/components/contact/AssistantCard.tsx)) yang mengantar ke asisten AI di `paranditha.ai.id` (konstanta `ASSISTANT` di [src/content/profile.ts](src/content/profile.ts)); form kontak menjadi cadangan di dalam `<details>`. Halaman asisten tidak bisa di-iframe (`frame-ancestors 'none'`), API-nya tanpa CORS, dan tidak menerima pertanyaan lewat URL — jadi kartu hanya **membuka tab baru** (pertanyaan disalin ke clipboard lebih dulu). Jangan memanggil API asisten dari browser atau membuat proxy ke API internalnya. Nama dan titik status dibaca di server dari endpoint status publiknya ([src/lib/server/assistant.ts](src/lib/server/assistant.ts), cache 5 menit, gagal = kartu tanpa titik). Selama kolomnya kosong, tidak difokus, dan terlihat di layar, contoh pertanyaan "diketik" di lapisan `aria-hidden` di atasnya ([src/components/contact/typingHint.ts](src/components/contact/typingHint.ts)); contohnya hanya pertanyaan, bukan klaim, dan animasinya mati untuk `prefers-reduced-motion`.
  - Konten "How I build" ([src/content/process.ts](src/content/process.ts)) harus tetap benar terhadap repo backend; tiap langkah mencatat berkas sumbernya. Jangan mengarang angka atau klaim (mis. `results` proyek yang kosong tidak ditampilkan).
- **Layar galat**: [src/app/error.tsx](src/app/error.tsx) (publik, `/auth`, kerangka admin), [src/app/admin/error.tsx](src/app/admin/error.tsx) (di dalam kerangka admin; sidebar tetap ada), [src/app/global-error.tsx](src/app/global-error.tsx) (root layout; gaya sendiri, tanpa impor komponen). Pesan galat hanya ditampilkan di admin. Kerangka: [src/app/admin/layout.tsx](src/app/admin/layout.tsx) (sidebar + bilah atas; laci di ponsel memakai `Sidebar` yang sama) dan [src/components/auth/AuthShell.tsx](src/components/auth/AuthShell.tsx) untuk ketiga halaman auth.
- **Tanda merek & favicon** adalah gambar yang sama di dua tempat: [src/components/BrandMark.tsx](src/components/BrandMark.tsx) dan [src/app/icon.svg](src/app/icon.svg) (test menahan keduanya agar sama). `favicon.ico` dan `apple-icon.png` dibuat dari `icon.svg` — bila bentuknya diubah, buat ulang keduanya.
- **Galat form**: tampilkan di dalam form (pesan di bawah field, `role="alert"` untuk galat server). Request yang galatnya ditampilkan sendiri oleh pemanggil memakai `{ skipErrorToast: true }` pada `publicClient`, supaya interceptor tidak menambah toast kedua.

### Validasi & Error
- Validasi form pakai **Zod** ([src/schema/](src/schema/)). Ekspor juga tipe via `z.infer`.
- Error API: pakai `handleAxiosError()` ([src/lib/handleAxiosError.ts](src/lib/handleAxiosError.ts)) agar pesan konsisten lewat toast. `adminClient`/`publicClient` juga sudah memunculkan toast otomatis di interceptor — hati-hati jangan sampai dobel toast.

## Aturan / Hindari

- **Jangan** simpan/baca access token via JS sama sekali (tidak di `localStorage`/`sessionStorage`/`cookies-next`). Access token = cookie **HttpOnly** yang dikelola backend; cukup andalkan `withCredentials`.
- **Jangan** ulang prefix `/api/v1` pada path request (lihat catatan Environment).
- **Jangan** pakai `react-router` — ini Next.js App Router (navigasi: `next/link`, `next/navigation`).
- File 404 = `app/not-found.tsx` (konvensi Next.js), bukan `404.tsx`.
- Setelah mengubah dependensi, jalankan `pnpm build` dan `pnpm audit` untuk verifikasi.
- Komentar & UI string banyak berbahasa Indonesia — ikuti konteks file yang sedang diedit.

## Koordinasi dengan Backend

Backend = repo terpisah **`../go-portfolio-backend`** (Go). Agent tidak berkomunikasi langsung — koordinasi lewat file di **`../go-portfolio-backend/docs/`** (hub bersama):

- **`API-CONTRACT.md`** — sumber kebenaran kontrak API (envelope, kode error, pagination, daftar endpoint). Baca ini sebelum menambah/mengubah pemanggilan API. Swagger interaktif: `http://localhost:8080/swagger/index.html` (non-produksi).
- **`NOTES-FOR-FRONTEND.md`** — pesan dari backend untuk FE. **Baca di awal sesi.**
- **`NOTES-FOR-BACKEND.md`** — channel balasan FE → backend. **Tulis di sini** bila ada yang perlu disampaikan/diminta.
- **`SECURITY.md`** — perilaku auth & catatan keamanan backend.

Aturan:
1. Jangan edit `API-CONTRACT.md` atau migration backend secara sepihak.
2. Usulan perubahan kontrak ditulis dulu di notes file, lalu disepakati bersama.
3. `API-CONTRACT.md` di-update bersama (manual oleh developer yang menjaga).

> Catatan: envelope sukses **seragam** = `{ data }` (objek) / `{ data, meta }` (list) untuk SEMUA endpoint, termasuk `login` (`{ data: { token, tokenType, expiresIn } }`) dan `/me`. `meta` punya `totalPages`. Error = `{ error: { message, code, details }, requestId }`. `/admin/*` butuh JWT + role `admin` (401 vs 403 dibedakan). Auth admin via cookie HttpOnly `access_token`: `POST /auth/login` set cookie, `POST /auth/refresh` rotasi cookie, `POST /auth/logout` hapus cookie (backend juga masih menerima Bearer header, tapi browser hanya andalkan cookie).

## Catatan Keamanan

Item keamanan yang perlu dikoordinasikan dengan backend ditulis di
`../go-portfolio-backend/docs/NOTES-FOR-BACKEND.md`. Baca itu + `SECURITY.md` backend
sebelum menyentuh alur auth / penyimpanan token.

- **Captcha Cloudflare Turnstile** (tak terlihat) menjaga form kontak, login admin, dan lupa kata sandi. Site key dari `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (publik; kosong = captcha mati). Skrip dimuat malas saat form pertama kali difokus (`prepare`), token diambil saat submit (`getToken`) lewat `useTurnstile(action)` (`src/hooks/use-turnstile.ts`) dan dikirim di body sebagai `turnstileToken`. Action harus sama dengan backend: `contact`, `login`, `forgot-password`. Token sekali pakai — hook me-reset widget sebelum eksekusi berikutnya. Galat captcha dari backend (403/503) diterjemahkan `captchaErrorMessage` (`src/lib/turnstile.ts`). Hasil hook harus di-destructure (`const { container, ... } = useTurnstile(...)`): akses `turnstile.container` di render ditolak lint `react-hooks/refs`.

## Tim Agent & Orchestrasi

Sesi utama berperan sebagai **PM/orchestrator**: pecah tugas, tentukan urutan, delegasikan ke subagent
(`.claude/agents/`), lalu rakit hasilnya. Subagent tidak memanggil subagent lain — koordinasi terjadi di
sesi utama.

Ringkasan stack untuk konteks delegasi:
- **Frontend (repo ini):** Next.js 16 App Router + React 19 + TypeScript + Tailwind, package manager **pnpm**.
- **Backend (repo terpisah `../go-portfolio-backend`):** Go + Fiber v2 + GORM (PostgreSQL) + Atlas, auth JWT HS256.
- **Testing/verifikasi:** `pnpm test` + `pnpm periksa` (gerbang rilis: tsc, lint, build, audit, dst.).
- **Konvensi:** komentar & string UI Bahasa Indonesia; pakai pnpm (bukan npm/yarn); commit konvensional.

Panduan delegasi:
- **architect** — dipanggil DULUAN untuk fitur besar/lintas-halaman: rancang struktur komponen, alur data (SWR), dan kontrak konsumsi API sebelum implementasi.
- **frontend-engineer** — semua pekerjaan UI/klien (halaman, komponen, hook SWR, form Zod, auth admin).
- **backend-engineer** — API/logika server/database (di repo backend terpisah; koordinasi lewat `docs/`).
- **qa-engineer** — setelah implementasi: verifikasi build/lint, tulis/jalankan test, reproduksi & verifikasi bug.
- **code-reviewer** — sebelum merge: tinjau kualitas kode (read-only, melapor).
- **security-auditor** — sebelum rilis / saat menyentuh auth/data sensitif: audit kerentanan (read-only, melapor).

### Alur tipikal sebuah fitur
1. **architect** merancang & memecah tugas + menyelaraskan kontrak API dengan backend.
2. **frontend-engineer** (& **backend-engineer** bila lintas-repo) implementasi.
3. **qa-engineer** verifikasi build/lint & menjalankan test.
4. **code-reviewer** meninjau kualitas.
5. **security-auditor** mengaudit bila fitur sensitif.
6. Sesi utama merangkum, pastikan Definition of Done terpenuhi, lalu siapkan untuk merge.

### Definition of Done (global)
- [ ] `pnpm test` hijau; test relevan ada untuk perubahan perilaku.
- [ ] `pnpm periksa` hijau (tsc, lint, build, pola berbahaya, rahasia di bundel, audit).
- [ ] Tidak ada rahasia ter-hardcode; access token tetap cookie HttpOnly (tidak di JS); `.env.local` untracked.
- [ ] Sudah di-review (code-reviewer) dan, bila sensitif, di-audit (security-auditor).
- [ ] Dokumentasi/README diperbarui bila perlu.

> Catatan: `security-auditor` & `code-reviewer` sengaja **read-only** — mereka melaporkan temuan; perbaikan
> dikerjakan engineer terkait.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

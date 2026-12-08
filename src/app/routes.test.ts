import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

/**
 * Bentuk rute setelah beranda tur 3D diganti beranda tanpa 3D. Halaman-halaman
 * ini komponen server async (mengambil data, memuat next/font lewat layout)
 * dan tidak bisa dirender di jsdom, jadi yang dijaga adalah sumbernya.
 */
describe("rute beranda", () => {
  it("`/` memakai kerangka situs dan boleh diindeks", () => {
    const home = read("src/app/page.tsx");
    expect(home).toContain("<SiteShell>");
    expect(home).toMatch(/<HomeHero[\s>]/);
    // Hanya canonical yang disetel di sini; judul, Open Graph, dan robots
    // diwarisi dari root layout. Menambah `openGraph`/`robots` di sini akan
    // MENGGANTI milik root layout seluruhnya.
    const metadata = home.match(
      /export const metadata: Metadata = \{([\s\S]*?)\n\};/,
    )?.[1];
    expect(metadata?.replace(/\s+/g, " ").trim()).toBe(
      'alternates: { canonical: "/" },',
    );
    expect(home).not.toMatch(/noindex|index:\s*false/);
  });

  it("halaman publik yang dirombak tidak memuat three.js (hanya /playground)", () => {
    const berkas = [
      "src/app/page.tsx",
      "src/app/projects/page.tsx",
      "src/app/projects/[slug]/page.tsx",
      "src/app/not-found.tsx",
      "src/app/error.tsx",
      ...readdirSync(join(process.cwd(), "src/components/site")).map(
        (f) => `src/components/site/${f}`,
      ),
    ];
    for (const path of berkas) {
      expect(read(path), path).not.toMatch(
        /from "(three|@react-three\/[^"]+)"|components\/(playground|tour)\//,
      );
    }
    expect(existsSync(join(process.cwd(), "src/components/tour"))).toBe(false);
  });

  it("`/tour` (alamat pratinjau lama) dialihkan ke `/`, sementara, dan halamannya sudah tidak ada", async () => {
    expect(existsSync(join(process.cwd(), "src/app/tour"))).toBe(false);
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toEqual([
      { source: "/tour", destination: "/", permanent: false },
    ]);
  });

  it("semua route mengirim header keamanan, termasuk HSTS dan CSP dasar", async () => {
    const rules = await nextConfig.headers?.();
    const all = rules?.find((r) => r.source === "/:path*");
    const h = Object.fromEntries(
      (all?.headers ?? []).map((x) => [x.key.toLowerCase(), x.value]),
    );
    expect(h["strict-transport-security"]).toMatch(/^max-age=\d+/);
    // Tanpa preload: masuk daftar preload browser praktis tidak bisa ditarik.
    expect(h["strict-transport-security"]).not.toMatch(/preload/);
    const csp = h["content-security-policy"];
    for (const d of [
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
    ]) {
      expect(csp).toContain(d);
    }
    // Skrip tema inline di <head> dan runtime Next.js butuh skrip inline:
    // script-src/default-src di sini akan memecah halaman tanpa nonce.
    expect(csp).not.toMatch(/script-src|default-src/);
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
  });

  it("beranda lama `/classic` sudah dihapus dan tidak disebut sitemap", () => {
    expect(existsSync(join(process.cwd(), "src/app/classic"))).toBe(false);
    const sitemap = read("src/app/sitemap.ts");
    expect(sitemap).not.toMatch(/classic|\/tour/);
    // Tiga route statis publik tetap terdaftar.
    for (const route of ["/`", "/projects`", "/playground`"]) {
      expect(sitemap).toContain("${siteUrl}" + route);
    }
  });

  it("tema area kerja dipasang skrip inline di <head>, bukan next/script — satu-satunya skrip di sana", () => {
    // <Script beforeInteractive> baru berjalan setelah paint pertama: pengguna
    // tema terang melihat halaman gelap sekejap di setiap pemuatan /admin.
    const layout = read("src/app/layout.tsx");
    const head = layout.slice(
      layout.indexOf("<head>"),
      layout.indexOf("</head>"),
    );
    expect(head).toContain(
      "<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />",
    );
    // Skrip mode tur dan intro pembuka ikut hilang bersama berandanya.
    expect(head.match(/<script /g)).toHaveLength(1);
    expect(layout).not.toMatch(/TOUR_MODE_SCRIPT|INTRO_SESSION_SCRIPT/);
    expect(layout).not.toMatch(/from "next\/script"/);
    // Sebagai JSX (komentar boleh menyebut namanya).
    expect(layout).not.toMatch(/<Script\s+(id|strategy)=/);
  });
});

describe("canonical", () => {
  /** Semua `page.tsx` di bawah src/app, sebagai path relatif. */
  function pages(dir = "src/app"): string[] {
    return readdirSync(join(process.cwd(), dir), {
      withFileTypes: true,
    }).flatMap((entry) =>
      entry.isDirectory()
        ? pages(`${dir}/${entry.name}`)
        : entry.name === "page.tsx"
          ? [`${dir}/${entry.name}`]
          : [],
    );
  }
  /** Area yang dikecualikan robots.txt: tidak butuh canonical. */
  const isPrivate = (path: string) => /^src\/app\/(admin|auth)\//.test(path);

  it("root layout tidak punya canonical bawaan: halaman yang lupa menyetelnya tidak boleh mengaku duplikat beranda", () => {
    const layout = read("src/app/layout.tsx");
    const metadata = layout.slice(
      layout.indexOf("export const metadata"),
      layout.indexOf("export default function RootLayout"),
    );
    // Sebagai properti (komentar boleh menyebut namanya).
    expect(metadata).not.toMatch(/^\s*(alternates|canonical)\s*:/m);
  });

  it("tiap halaman publik menyetel canonical-nya sendiri, di halaman itu atau di layout sefoldernya", () => {
    const publicPages = pages().filter((path) => !isPrivate(path));
    // Penjaga terhadap daftar kosong (mis. struktur folder berubah):
    // /, /projects, /projects/[slug], /playground.
    expect(publicPages.length).toBeGreaterThanOrEqual(4);
    const missing = publicPages.filter((path) => {
      const layoutPath = path.replace(/page\.tsx$/, "layout.tsx");
      const own = read(path);
      const sibling =
        layoutPath !== "src/app/layout.tsx" &&
        existsSync(join(process.cwd(), layoutPath))
          ? read(layoutPath)
          : "";
      return !/alternates:\s*\{\s*canonical/.test(own + sibling);
    });
    expect(missing).toEqual([]);
  });

  it("canonical beranda adalah `/`", () => {
    expect(read("src/app/page.tsx")).toMatch(
      /alternates:\s*\{\s*canonical:\s*"\/"\s*\}/,
    );
  });
});

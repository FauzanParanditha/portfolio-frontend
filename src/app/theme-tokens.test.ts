import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * jsdom tidak menghitung CSS, jadi tema dijaga dari sumbernya: token tiap tema
 * lengkap, dan pasangan teks/latar memenuhi kontras WCAG AA.
 */
const akar = process.cwd();
const css = readFileSync(join(akar, "src/app/globals.css"), "utf8");

type Tokens = Record<string, string>;

/** Isi blok `selector { ... }` pertama sebagai peta token → nilai. */
function block(selector: string): Tokens {
  const awal = css.indexOf(selector + " {");
  expect(awal, `blok ${selector}`).toBeGreaterThan(-1);
  const isi = css.slice(awal, css.indexOf("}", awal));
  return Object.fromEntries(
    [...isi.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

const bawaan = block(":root");
const tema: Record<string, Tokens> = {
  // Halaman publik: token bawaan saja.
  publik: bawaan,
  // Area kerja: yang tidak ditimpa jatuh ke bawaan.
  gelap: { ...bawaan, ...block(':root[data-theme="dark"]') },
  terang: { ...bawaan, ...block(':root[data-theme="light"]') },
};

// --- warna -----------------------------------------------------------------
type Rgb = [number, number, number];

function hsl(value: string): Rgb {
  const m = value.match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  if (!m) throw new Error(`bukan "H S% L%": ${value}`);
  const h = Number(m[1]) / 360;
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const kanal = (t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [kanal(h + 1 / 3), kanal(h), kanal(h - 1 / 3)];
}

/** `depan` beralfa `a` di atas `belakang`. */
const campur = (depan: Rgb, belakang: Rgb, a: number): Rgb =>
  depan.map((c, i) => c * a + belakang[i] * (1 - a)) as Rgb;

function luminans([r, g, b]: Rgb): number {
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function kontras(a: Rgb, b: Rgb): number {
  const [terang, gelap] = [luminans(a), luminans(b)].sort((x, y) => y - x);
  return (terang + 0.05) / (gelap + 0.05);
}

describe("token tema", () => {
  it("tema terang dan gelap mendefinisikan himpunan token yang sama", () => {
    const gelap = Object.keys(block(':root[data-theme="dark"]')).sort();
    const terang = Object.keys(block(':root[data-theme="light"]')).sort();
    expect(terang).toEqual(gelap);
    // Token warna bawaan semuanya ditimpa (radius bukan warna).
    const warnaBawaan = Object.keys(bawaan)
      .filter((k) => k !== "--radius")
      .sort();
    expect(gelap).toEqual(warnaBawaan);
  });

  it("tiap tema menyatakan color-scheme-nya (kontrol bawaan peramban ikut)", () => {
    const blokTerang = css.slice(css.indexOf(':root[data-theme="light"] {'));
    const blokGelap = css.slice(css.indexOf(':root[data-theme="dark"] {'));
    expect(blokTerang.slice(0, blokTerang.indexOf("}"))).toMatch(
      /color-scheme:\s*light;/,
    );
    expect(blokGelap.slice(0, blokGelap.indexOf("}"))).toMatch(
      /color-scheme:\s*dark;/,
    );
  });

  // [teks, latar, kontras minimum]
  const pasanganTeks: [string, string][] = [
    ["--foreground", "--background"],
    ["--muted-foreground", "--background"],
    ["--card-foreground", "--card"],
    ["--muted-foreground", "--card"],
    ["--popover-foreground", "--popover"],
    ["--muted-foreground", "--popover"],
    ["--primary-foreground", "--primary"],
    ["--secondary-foreground", "--secondary"],
    ["--muted-foreground", "--muted"],
    ["--accent-foreground", "--accent"],
    ["--sidebar-foreground", "--sidebar-background"],
    ["--muted-foreground", "--sidebar-background"],
    ["--sidebar-accent-foreground", "--sidebar-accent"],
    // `text-destructive` dipakai sebagai warna teks (galat form, tombol hapus).
    ["--destructive", "--background"],
    ["--destructive", "--card"],
  ];

  describe.each(Object.entries(tema))("tema %s", (nama, t) => {
    it.each(pasanganTeks)("teks %s di atas %s ≥ 4.5:1", (teks, latar) => {
      expect(kontras(hsl(t[teks]), hsl(t[latar]))).toBeGreaterThanOrEqual(4.5);
    });

    it("toast berstatus: teks terbaca di atas latar campurannya", () => {
      // Lihat toast.tsx: latar = warna status 14% (16% untuk destructive)
      // dicampur ke kartu; teks = warna status.
      const kartu = hsl(t["--card"]);
      for (const [token, kadar] of [
        ["--toast-info", 0.14],
        ["--toast-success", 0.14],
        ["--toast-warning", 0.14],
        ["--destructive", 0.16],
      ] as const) {
        const warna = hsl(t[token]);
        expect(
          kontras(warna, campur(warna, kartu, kadar)),
          `${nama} ${token}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("cincin fokus terlihat di atas latar halaman dan kartu (≥ 3:1)", () => {
      for (const latar of ["--background", "--card", "--sidebar-background"]) {
        expect(
          kontras(hsl(t["--ring"]), hsl(t[latar])),
          `${nama} ${latar}`,
        ).toBeGreaterThanOrEqual(3);
      }
    });
  });

  // Dua pemeriksaan berikut hanya untuk area kerja: token bawaan dipakai
  // halaman publik, yang tidak punya tombol hapus maupun form admin.
  describe.each(["gelap", "terang"])("tema %s (area kerja)", (nama) => {
    const t = tema[nama];

    // Garis tepi kolom isian adalah satu-satunya penanda bahwa itu kolom
    // isian (WCAG 1.4.11).
    it("garis tepi kolom isian ≥ 3:1 di atas kartu", () => {
      expect(
        kontras(hsl(t["--input"]), hsl(t["--card"])),
      ).toBeGreaterThanOrEqual(3);
    });

    it("teks tombol hapus terbaca di atas warna merahnya", () => {
      expect(
        kontras(hsl(t["--destructive-foreground"]), hsl(t["--destructive"])),
      ).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe("area kerja tidak memakai warna yang hanya cocok untuk satu tema", () => {
  const FOLDER = [
    "src/app/admin",
    "src/app/auth",
    "src/components/admin",
    "src/components/auth",
    "src/components/theme",
  ];
  const BERKAS = [
    "src/components/FormInput.tsx",
    "src/components/PasswordInput.tsx",
    "src/components/FullScreenLoader.tsx",
    "src/components/ErrorScreen.tsx",
    "src/app/error.tsx",
    "src/app/not-found.tsx",
  ];

  function jelajah(dir: string): string[] {
    return readdirSync(join(akar, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? jelajah(join(dir, e.name))
        : /\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name)
          ? [join(dir, e.name)]
          : [],
    );
  }

  const semua = [...FOLDER.flatMap(jelajah), ...BERKAS];

  // Putih/hitam/abu yang ditulis langsung tidak ikut berganti tema: cincin
  // fokus putih hilang di latar putih, teks zinc-400 pudar di tema terang.
  const TETAP =
    /(?<![\w:-])(?:[a-z-]+:)*(?:text|bg|border|outline|decoration|ring|accent|fill|stroke)-(?:white|black|(?:zinc|gray|slate|neutral|red)-\d+)\b/g;

  it("daftar berkasnya tidak kosong", () => {
    expect(semua.length).toBeGreaterThan(15);
  });

  it.each(semua)("%s", (berkas) => {
    const sumber = readFileSync(join(akar, berkas), "utf8");
    const temuan = (sumber.match(TETAP) ?? []).filter(
      // Varian `light:` memang ditulis untuk satu tema — itu pasangannya.
      (kelas) => !kelas.startsWith("light:"),
    );
    expect(temuan).toEqual([]);
  });
});

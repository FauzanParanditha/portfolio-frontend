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

// Selektor blok token situs (lihat globals.css). Blok terang juga dipasang
// pada "pulau" berwarna tetap di tema gelap.
const PULAU = ':root[data-site-theme="dark"] .site :is(.band-ink, .site-fixed)';
const SITUS_TERANG = `.site,\n  ${PULAU}`;
const SITUS_GELAP = ':root[data-site-theme="dark"] .site';
/** Blok gelap situs: kemunculan selektornya yang diikuti langsung " {". */
const situsGelap = block(SITUS_GELAP);

/** Warna palet (`--color-*`, boleh berangka) di blok yang diawali `awal`. */
function paletDi(awal: number): Record<string, string> {
  const isi = css.slice(awal, css.indexOf("}", awal));
  return Object.fromEntries(
    [...isi.matchAll(/(--color-[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [
      m[1],
      m[2].trim().toLowerCase(),
    ]),
  );
}
const paletGelap = paletDi(css.indexOf(SITUS_GELAP + " {"));
const tema: Record<string, Tokens> = {
  // Halaman publik: token bawaan saja.
  publik: bawaan,
  // Area kerja: yang tidak ditimpa jatuh ke bawaan.
  gelap: { ...bawaan, ...block(':root[data-theme="dark"]') },
  terang: { ...bawaan, ...block(':root[data-theme="light"]') },
  // Halaman publik yang dibungkus `.site` (palet krem & bara): token yang
  // tidak ditimpa jatuh ke bawaan.
  situs: { ...bawaan, ...block(SITUS_TERANG) },
  // Tema gelap situs: menimpa token terang situs.
  "situs gelap": {
    ...bawaan,
    ...block(SITUS_TERANG),
    ...situsGelap,
  },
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

const keLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const keSrgb = (c: number) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

function keOklab(rgb: Rgb): Rgb {
  const [r, g, b] = rgb.map(keLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const t = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * t,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * t,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * t,
  ];
}

function dariOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const t = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * t,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * t,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * t,
  ].map((c) => Math.min(1, Math.max(0, keSrgb(c)))) as Rgb;
}

/** Sama dengan CSS `color-mix(in oklab, a kadar, b)`. */
function campurOklab(a: Rgb, b: Rgb, kadar: number): Rgb {
  const [x, y] = [keOklab(a), keOklab(b)];
  return dariOklab(x.map((c, i) => c * kadar + y[i] * (1 - kadar)) as Rgb);
}

function luminans(rgb: Rgb): number {
  const [r, g, b] = rgb.map(keLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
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
      // Lihat toast.tsx: latar = color-mix(in oklab) warna status 14% (16%
      // untuk destructive) ke kartu; teks = warna status, PEKAT. Test di
      // bawah ("toast: teks ... tanpa alfa") menjaga anggapan itu.
      const kartu = hsl(t["--card"]);
      for (const [token, kadar] of [
        ["--toast-info", 0.14],
        ["--toast-success", 0.14],
        ["--toast-warning", 0.14],
        ["--destructive", 0.16],
      ] as const) {
        const warna = hsl(t[token]);
        expect(
          kontras(warna, campurOklab(warna, kartu, kadar)),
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

describe("token situs publik (.site)", () => {
  const warnaBawaan = Object.keys(bawaan)
    .filter((k) => k !== "--radius")
    .sort();

  it("menimpa setiap token warna bawaan — tidak ada yang bocor dari tema gelap", () => {
    expect(Object.keys(block(SITUS_TERANG)).sort()).toEqual(warnaBawaan);
  });

  it("tema gelap situs juga menimpa setiap token warna bawaan", () => {
    const hsl = Object.keys(situsGelap).filter(
      (k) => !k.startsWith("--color-"),
    );
    expect(hsl.sort()).toEqual(warnaBawaan);
  });

  it("menyatakan color-scheme terang, gelap di tema gelap, dan `:root` (area kerja, /playground) tetap gelap", () => {
    const situs = css.slice(css.indexOf(".site {"));
    expect(situs.slice(0, situs.indexOf("}"))).toMatch(
      /color-scheme:\s*light;/,
    );
    const gelap = css.slice(css.indexOf(SITUS_GELAP + " {"));
    expect(gelap.slice(0, gelap.indexOf("}"))).toMatch(/color-scheme:\s*dark;/);
    const akar = css.slice(css.indexOf(":root {"));
    expect(akar.slice(0, akar.indexOf("}"))).toMatch(/color-scheme:\s*dark;/);
    expect(bawaan["--background"]).toBe("0 0% 0%");
  });

  // Palet Ember: `@theme` yang memuat --color-ember.
  const palet = paletDi(
    css.lastIndexOf("@theme {", css.indexOf("--color-ember:")),
  );

  it("pulau berwarna tetap mengembalikan TEPAT palet asli untuk setiap warna yang ditimpa tema gelap", () => {
    const pulau = paletDi(css.lastIndexOf(PULAU + " {"));
    const ditimpa = Object.keys(paletGelap).sort();
    expect(ditimpa).toContain("--color-ink-2");
    expect(Object.keys(pulau).sort()).toEqual(ditimpa);
    for (const k of ditimpa) expect(pulau[k], k).toBe(palet[k]);
  });

  // Peran palet di tema gelap: teks di atas permukaannya tetap terbaca.
  const hex = (h: string): Rgb =>
    [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
  it.each([
    ["--color-ink", "--color-cream"],
    ["--color-ink", "--color-paper"],
    ["--color-ink", "--color-sand"],
    ["--color-stone", "--color-cream"],
    ["--color-stone", "--color-paper"],
    ["--color-stone", "--color-sand"],
    ["--color-clay", "--color-cream"],
    ["--color-clay", "--color-paper"],
    // Tombol `bg-ink text-cream` di bagian krem.
    ["--color-cream", "--color-ink"],
  ])("tema gelap: %s di atas %s ≥ 4.5:1", (teks, latar) => {
    expect(
      kontras(hex(paletGelap[teks]), hex(paletGelap[latar])),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("tema terang penuh: pita tinta menjadi krem", () => {
  const PITA = ':root[data-site-theme="light"] .site .band-ink';
  const PITA_BALIK = PITA + ':not(.site-fixed)';
  const pita = paletDi(css.indexOf(PITA_BALIK + " {"));
  const tetap = paletDi(css.indexOf(PITA + " .site-fixed {"));
  const hex = (h: string): Rgb => {
    const v = h.length === 4 ? h.replace(/\w/g, (c) => c + c) : h;
    return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as Rgb;
  };

  it.each([
    ["--color-cream", "--color-ink"],
    ["--color-cream", "--color-ink-2"],
    ["--color-dust", "--color-ink"],
    ["--color-ember-hot", "--color-ink"],
    ["--color-peach", "--color-ink"],
    // Tombol `bg-cream text-ink` (gelap bertulisan krem) dan hover persik.
    ["--color-ink", "--color-cream"],
    ["--color-ink", "--color-peach"],
  ])("%s di atas %s ≥ 4.5:1", (teks, latar) => {
    expect(kontras(hex(pita[teks]), hex(pita[latar]))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("`.site-fixed` di dalam pita mengembalikan setiap warna yang dibalik ke palet asli", () => {
    const palet = paletDi(
      css.lastIndexOf("@theme {", css.indexOf("--color-ember:")),
    );
    expect(Object.keys(tetap).sort()).toEqual(Object.keys(pita).sort());
    for (const k of Object.keys(pita)) {
      // `white` bukan palet Ember: bawaan Tailwind.
      const asli = k === "--color-white" ? "#fff" : palet[k];
      expect(tetap[k], k).toBe(asli);
    }
  });
});

describe("toast: model kontras di atas sesuai kodenya", () => {
  const toast = readFileSync(join(akar, "src/components/ui/toast.tsx"), "utf8");

  it("kadar campuran latar sama dengan yang dihitung", () => {
    const kadar = [
      ...toast.matchAll(
        /color-mix\(in_oklab,hsl\(var\((--[a-z-]+)\)\)_(\d+)%,hsl\(var\(--card\)\)\)/g,
      ),
    ].map((m) => `${m[1]} ${m[2]}`);
    expect(kadar.sort()).toEqual([
      "--destructive 16",
      "--toast-info 14",
      "--toast-success 14",
      "--toast-warning 14",
    ]);
  });

  // Dulu teksnya beralfa 0,95 dan deskripsinya `opacity-90`: kontras nyata
  // turun sampai ~3,8:1 sementara test (yang menghitung warna pekat) hijau.
  it("teks dan deskripsi toast tanpa alfa", () => {
    expect(toast).not.toMatch(/text-\[hsl\(var\(--[a-z-]+\)\/[\d.]+\)\]/);
    const awal = toast.indexOf("<ToastPrimitives.Description");
    expect(awal).toBeGreaterThan(-1);
    expect(toast.slice(awal, toast.indexOf("/>", awal))).not.toMatch(
      /\bopacity-\d/,
    );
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

  // Putih/hitam/warna palet yang ditulis langsung tidak ikut berganti tema:
  // cincin fokus putih hilang di latar putih, teks zinc-400 pudar di terang.
  const PALET =
    "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
  const TETAP = new RegExp(
    `^(?:text|bg|border|outline|decoration|ring|ring-offset|accent|fill|stroke|from|to|via|divide|placeholder|caret|shadow)-(?:white|black|(?:${PALET})-\\d{2,3}|\\[#[0-9a-fA-F]{3,8}\\])(?:/\\d+)?$`,
  );

  /** Kelas berwarna tetap di `sumber`, apa pun variannya (`hover:`, `data-[…]:`, `2xl:`). */
  function warnaTetap(sumber: string): string[] {
    return (sumber.match(/[^\s"'`{}()<>,]+/g) ?? []).filter((kelas) => {
      const bagian = kelas.split(":");
      const utilitas = bagian.pop() ?? "";
      // Varian `light:` memang ditulis untuk satu tema — itu pasangannya.
      if (bagian.includes("light")) return false;
      return TETAP.test(utilitas);
    });
  }

  it("penjaganya mengenali kelas bervarian", () => {
    expect(
      warnaTetap(
        'className="text-white hover:bg-black/80 data-[state=open]:bg-white 2xl:text-zinc-400 group-[.x]:text-red-300 bg-[#fff]"',
      ),
    ).toHaveLength(6);
    expect(
      warnaTetap(
        'className="light:bg-amber-500 text-foreground bg-card/50 outline-ring eyebrow"',
      ),
    ).toEqual([]);
  });

  it("daftar berkasnya tidak kosong", () => {
    expect(semua.length).toBeGreaterThan(15);
  });

  it.each(semua)("%s", (berkas) => {
    const sumber = readFileSync(join(akar, berkas), "utf8");
    expect(warnaTetap(sumber)).toEqual([]);
  });
});

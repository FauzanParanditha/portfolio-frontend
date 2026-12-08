import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyTheme,
  applyThemeForPath,
  isThemedPath,
  parseThemePreference,
  readSystemPrefersLight,
  readThemePreference,
  resetThemeForTest,
  resolveTheme,
  SITE_THEME_ATTRIBUTE,
  subscribeThemePreference,
  THEME_ATTRIBUTE,
  themeAreaFor,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
  writeThemePreference,
} from "./theme";

const root = document.documentElement;

/** Perangkat pura-pura terang/gelap. */
function setSystem(light: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("light") ? light : !light,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  window.localStorage.clear();
  root.removeAttribute(THEME_ATTRIBUTE);
  root.removeAttribute(SITE_THEME_ATTRIBUTE);
  resetThemeForTest();
  setSystem(false);
});

afterEach(() => {
  window.history.pushState({}, "", "/");
  vi.restoreAllMocks();
});

describe("isThemedPath", () => {
  it.each([
    ["/admin", true],
    ["/admin/contact-messages", true],
    ["/auth/login", true],
    ["/auth", true],
    ["/", false],
    ["/projects", false],
    ["/projects/admin", false],
    // Awalan yang mirip bukan area kerja.
    ["/administrator", false],
    ["/authors", false],
  ])("%s → %s", (path, expected) => {
    expect(isThemedPath(path)).toBe(expected);
  });
});

describe("themeAreaFor", () => {
  it.each([
    ["/admin", "app"],
    ["/auth/login", "app"],
    ["/", "site"],
    ["/projects", "site"],
    ["/projects/admin", "site"],
    ["/halaman-tidak-ada", "site"],
    ["/administrator", "site"],
    ["/playground", null],
    ["/playground/x", null],
    // Awalan yang mirip bukan /playground.
    ["/playgrounds", "site"],
  ])("%s → %s", (path, expected) => {
    expect(themeAreaFor(path)).toBe(expected);
  });
});

describe("parseThemePreference / resolveTheme", () => {
  it("nilai tak dikenal dianggap ikut sistem", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    for (const v of ["system", "", null, undefined, "LIGHT", 1]) {
      expect(parseThemePreference(v)).toBe("system");
    }
  });

  it("pilihan eksplisit mengalahkan perangkat; 'system' mengikutinya", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });
});

describe("THEME_SCRIPT (skrip pra-paint)", () => {
  const run = () => new Function(THEME_SCRIPT)();

  // Skrip ditulis sebagai teks, terpisah dari fungsi di atas: di sinilah
  // keduanya dijaga tetap sepakat untuk SEMUA kombinasi.
  const paths = [
    "/",
    "/projects",
    "/admin",
    "/admin/tags",
    "/auth/login",
    // Awalan yang mirip bukan area kerja.
    "/administrator",
    "/authors",
    "/playground",
    "/playground/x",
    "/playgrounds",
  ];
  const stored = [null, "light", "dark", "system", "rusak"];
  const systems = [true, false];
  const cases = paths.flatMap((path) =>
    stored.flatMap((value) =>
      systems.map((light) => [path, value, light] as const),
    ),
  );

  it.each(cases)(
    "jalur %s, tersimpan %s, perangkat terang=%s",
    (path, value, light) => {
      window.history.pushState({}, "", path);
      if (value !== null) window.localStorage.setItem(THEME_STORAGE_KEY, value);
      setSystem(light);

      run();

      const area = themeAreaFor(path);
      const theme = resolveTheme(parseThemePreference(value), light);
      expect(root.getAttribute(THEME_ATTRIBUTE)).toBe(
        area === "app" ? theme : null,
      );
      expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe(
        area === "site" ? theme : null,
      );
    },
  );

  it("storage diblokir: tetap memasang tema dari perangkat", () => {
    window.history.pushState({}, "", "/admin");
    setSystem(true);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("diblokir");
    });

    expect(run).not.toThrow();
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
  });

  it("peramban tanpa matchMedia: dianggap gelap, sama seperti sesudah hidrasi", () => {
    window.history.pushState({}, "", "/admin");
    // @ts-expect-error — sengaja dihapus untuk meniru peramban lama.
    delete window.matchMedia;

    expect(run).not.toThrow();
    // Atributnya tetap dipasang: ia juga penanda "area kerja" bagi CSS, dan
    // ThemeController akan memasang nilai yang sama — tidak ada lompatan gaya.
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe(
      resolveTheme(readThemePreference(), readSystemPrefersLight()),
    );
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("dark");
  });
});

describe("penyimpanan pilihan", () => {
  it("bawaan 'system'; pilihan tersimpan dan dibaca kembali", () => {
    expect(readThemePreference()).toBe("system");

    writeThemePreference("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    resetThemeForTest(); // seperti memuat ulang halaman
    expect(readThemePreference()).toBe("light");
  });

  it("'system' menghapus pilihan tersimpan, supaya skrip pra-paint membaca perangkat", () => {
    writeThemePreference("dark");
    writeThemePreference("system");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(readThemePreference()).toBe("system");
  });

  it("storage diblokir: pilihan tetap berlaku selama halaman terbuka", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("diblokir");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("diblokir");
    });

    expect(() => writeThemePreference("light")).not.toThrow();
    expect(readThemePreference()).toBe("light");
  });

  it("pelanggan diberi tahu saat pilihan berubah, dan berhenti setelah dilepas", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeThemePreference(onChange);

    writeThemePreference("light");
    expect(onChange).toHaveBeenCalledTimes(1);

    unsubscribe();
    writeThemePreference("dark");
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("tab lain mengubah pilihan: nilai di memori dilupakan dan pelanggan diberi tahu", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeThemePreference(onChange);
    writeThemePreference("light");
    onChange.mockClear();

    // Tab lain menulis "dark" lalu peramban mengirim event storage.
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    window.dispatchEvent(
      new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: "dark" }),
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(readThemePreference()).toBe("dark");

    // Kunci lain tidak ada urusannya.
    window.dispatchEvent(new StorageEvent("storage", { key: "tour-mode" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe("kembali dari bfcache", () => {
  it("pilihan dibaca ulang: tab lain bisa mengubahnya selama halaman beku", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeThemePreference(onChange);
    writeThemePreference("light");
    onChange.mockClear();

    // Selama beku tidak ada event storage; hanya isinya yang berubah.
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(readThemePreference()).toBe("dark");

    // Pemuatan biasa (bukan dari bfcache) tidak perlu apa-apa.
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: false }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe("applyTheme", () => {
  it("memasang atribut, dan mencabutnya untuk null", () => {
    applyTheme("light");
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
    applyTheme(null);
    expect(root.hasAttribute(THEME_ATTRIBUTE)).toBe(false);
  });

  it("satu wilayah saja: memasang situs mencabut area kerja, dan sebaliknya", () => {
    applyTheme("dark", "app");
    applyTheme("light", "site");
    expect(root.hasAttribute(THEME_ATTRIBUTE)).toBe(false);
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("light");

    applyTheme("dark", "app");
    expect(root.hasAttribute(SITE_THEME_ATTRIBUTE)).toBe(false);
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("dark");

    // /playground tidak bertema: keduanya dicabut.
    applyTheme("dark", null);
    expect(root.hasAttribute(THEME_ATTRIBUTE)).toBe(false);
    expect(root.hasAttribute(SITE_THEME_ATTRIBUTE)).toBe(false);
  });

  it("applyThemeForPath: pilihan yang sama berlaku di situs dan area kerja", () => {
    writeThemePreference("light");
    applyThemeForPath("/projects");
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("light");
    applyThemeForPath("/admin");
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
    expect(root.hasAttribute(SITE_THEME_ATTRIBUTE)).toBe(false);
  });
});

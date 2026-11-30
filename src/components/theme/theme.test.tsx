import {
  resetThemeForTest,
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  writeThemePreference,
} from "@/lib/theme";
import { act, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeController } from "./ThemeController";
import { ThemeToggle } from "./ThemeToggle";

let pathname = "/admin";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const root = document.documentElement;
let notifySystem: (() => void) | undefined;
let systemLight = false;

beforeEach(() => {
  pathname = "/admin";
  systemLight = false;
  notifySystem = undefined;
  window.localStorage.clear();
  root.removeAttribute(THEME_ATTRIBUTE);
  resetThemeForTest();
  window.matchMedia = vi.fn((query: string) => ({
    get matches() {
      return query.includes("light") ? systemLight : !systemLight;
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => {
      notifySystem = cb;
    },
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ThemeController", () => {
  it("di area kerja memasang tema tersimpan", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    render(<ThemeController />);
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
  });

  it("tanpa pilihan mengikuti perangkat, dan ikut berubah saat perangkat berganti", () => {
    render(<ThemeController />);
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("dark");

    systemLight = true;
    act(() => notifySystem?.());
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
  });

  it("pilihan eksplisit tidak tergeser oleh perangkat", () => {
    systemLight = true;
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    render(<ThemeController />);
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("dark");
  });

  it("halaman publik tetap gelap: atribut dicabut walau pilihan 'light'", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    // Sisa dari halaman admin sebelumnya (navigasi sisi klien).
    root.setAttribute(THEME_ATTRIBUTE, "light");
    pathname = "/";
    render(<ThemeController />);
    expect(root.hasAttribute(THEME_ATTRIBUTE)).toBe(false);
  });

  it("berpindah beranda → login → beranda memasang lalu mencabut atribut", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    pathname = "/";
    const { rerender } = render(<ThemeController />);
    expect(root.hasAttribute(THEME_ATTRIBUTE)).toBe(false);

    pathname = "/auth/login";
    rerender(<ThemeController />);
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");

    pathname = "/";
    rerender(<ThemeController />);
    expect(root.hasAttribute(THEME_ATTRIBUTE)).toBe(false);
  });

  it("hidrasi tidak menimpa tema dari skrip pra-paint (tanpa kedip gelap)", async () => {
    // Keadaan nyata saat halaman dimuat: pilihan "light" tersimpan dan skrip
    // di <head> sudah memasang atributnya sebelum React berjalan.
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    root.setAttribute(THEME_ATTRIBUTE, "light");

    const nilai: (string | null)[] = [];
    const pengamat = new MutationObserver((catatan) => {
      for (const c of catatan) {
        nilai.push(c.oldValue, root.getAttribute(THEME_ATTRIBUTE));
      }
    });
    pengamat.observe(root, {
      attributes: true,
      attributeFilter: [THEME_ATTRIBUTE],
      attributeOldValue: true,
    });

    // Saat hidrasi, hook masih memegang nilai server ("gelap"). Kalau efeknya
    // memakai nilai itu, atribut sempat menjadi "dark" satu bingkai.
    const wadah = document.createElement("div");
    document.body.appendChild(wadah);
    let akar: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      akar = hydrateRoot(wadah, <ThemeController />);
    });
    for (const c of pengamat.takeRecords()) nilai.push(c.oldValue);
    pengamat.disconnect();

    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
    expect(nilai).not.toContain("dark");

    act(() => akar?.unmount());
    wadah.remove();
  });

  it("mengganti pilihan langsung terlihat", () => {
    render(<ThemeController />);
    act(() => writeThemePreference("light"));
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
    act(() => writeThemePreference("system"));
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("dark");
  });
});

describe("ThemeToggle", () => {
  const setup = () => {
    const user = userEvent.setup();
    render(
      <>
        <ThemeController />
        <ThemeToggle />
      </>,
    );
    return user;
  };

  it("menawarkan tiga pilihan, dengan yang aktif ditandai", async () => {
    const user = setup();
    // Nama tombol menyebut pilihan saat ini (bawaan: ikut sistem).
    await user.click(screen.getByRole("button", { name: "Theme: System" }));

    const options = screen.getAllByRole("menuitemradio");
    expect(options.map((o) => o.textContent)).toEqual([
      "Light",
      "Dark",
      "System",
    ]);
    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeChecked();
    expect(
      screen.getByRole("menuitemradio", { name: "Light" }),
    ).not.toBeChecked();
  });

  it("memilih Light: tersimpan, terpasang, dan nama tombol ikut berubah", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Theme: System" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Light" }));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
    expect(
      screen.getByRole("button", { name: "Theme: Light" }),
    ).toBeInTheDocument();
  });

  it("kembali ke System menghapus pilihan dan mengikuti perangkat", async () => {
    systemLight = true;
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const user = setup();
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("dark");

    await user.click(screen.getByRole("button", { name: "Theme: Dark" }));
    await user.click(screen.getByRole("menuitemradio", { name: "System" }));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
  });

  it("bisa dipakai dengan papan ketik saja", async () => {
    const user = setup();
    screen.getByRole("button", { name: "Theme: System" }).focus();
    await user.keyboard("{Enter}");
    // Menu terbuka dengan fokus di pilihan pertama ("Light"); panah bawah → "Dark".
    await user.keyboard("{ArrowDown}{Enter}");

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });
});

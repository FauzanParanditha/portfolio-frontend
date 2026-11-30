import { THEME_ATTRIBUTE, THEME_STORAGE_KEY } from "@/lib/theme";
import { act } from "@testing-library/react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GlobalError from "./global-error";

/**
 * `global-error` merender <html> sendiri, jadi dipasang langsung ke `document`
 * (berkas terpisah: ia mengganti seluruh dokumen jsdom). Yang diuji di sini
 * cabang KLIEN — tema dan fokus — yang tidak terlihat dari render ke teks.
 */
let akar: Root | undefined;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  window.localStorage.clear();
  window.matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  act(() => akar?.unmount());
  akar = undefined;
  window.history.pushState({}, "", "/");
  vi.restoreAllMocks();
});

function pasang() {
  act(() => {
    akar = createRoot(document);
    akar.render(<GlobalError error={new Error("uji")} retry={vi.fn()} />);
  });
}

describe("global-error.tsx di peramban", () => {
  it("di area kerja memakai tema pilihan pengguna", () => {
    window.history.pushState({}, "", "/admin/tags");
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    pasang();
    expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe(
      "light",
    );
  });

  it("di halaman publik tetap gelap walau pilihan 'light'", () => {
    window.history.pushState({}, "", "/projects");
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    pasang();
    expect(document.documentElement.hasAttribute(THEME_ATTRIBUTE)).toBe(false);
  });

  it("memindahkan fokus ke judul", () => {
    pasang();
    const judul = document.querySelector("h1");
    expect(judul?.textContent).toBe("The site couldn't load");
    expect(document.activeElement).toBe(judul);
  });
});

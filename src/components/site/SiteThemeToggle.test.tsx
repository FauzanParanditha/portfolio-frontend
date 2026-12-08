import {
  resetThemeForTest,
  SITE_THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
} from "@/lib/theme";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteThemeToggle } from "./SiteThemeToggle";

const root = document.documentElement;
let systemLight = true;

beforeEach(() => {
  systemLight = true;
  window.localStorage.clear();
  root.removeAttribute(SITE_THEME_ATTRIBUTE);
  resetThemeForTest();
  window.history.pushState({}, "", "/");
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("reduced-motion")
      ? false
      : query.includes("light")
        ? systemLight
        : !systemLight,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

describe("SiteThemeToggle", () => {
  it("satu klik langsung berganti, tanpa menu, dan pilihannya disimpan", async () => {
    const user = userEvent.setup();
    render(<SiteThemeToggle />);

    // Perangkat terang: tombol menawarkan tema gelap.
    const button = screen.getByRole("button", {
      name: "Switch to dark theme",
    });
    expect(screen.queryByRole("menu")).toBeNull();

    await user.click(button);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("dark");
    expect(button).toHaveAccessibleName("Switch to light theme");

    await user.click(button);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("light");
  });

  it("perangkat gelap tanpa pilihan: klik pertama ke terang", async () => {
    systemLight = false;
    const user = userEvent.setup();
    render(<SiteThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: "Switch to light theme" }),
    );
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("bisa dipakai dengan keyboard", async () => {
    const user = userEvent.setup();
    render(<SiteThemeToggle />);

    await user.tab();
    await user.keyboard("{Enter}");
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("dark");
  });
});

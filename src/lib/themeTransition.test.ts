import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  readThemePreference,
  resetThemeForTest,
  SITE_THEME_ATTRIBUTE,
  THEME_ATTRIBUTE,
} from "./theme";
import {
  changeThemePreference,
  revealRadius,
  THEME_SWITCHING_CLASS,
} from "./themeTransition";

const root = document.documentElement;
// Peramban di test (jsdom) tidak punya View Transitions; ditiru per test.
const doc = document as unknown as { startViewTransition?: unknown };

/** Perangkat pura-pura: terang/gelap dan pilihan gerak dikurangi. */
function setMedia({ light = false, reduced = false } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("reduced-motion")
      ? reduced
      : query.includes("light")
        ? light
        : !light,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

/** View Transitions tiruan: callback dijalankan langsung, janji selesai. */
function mockViewTransition() {
  const start = vi.fn((update: () => void) => {
    update();
    return { ready: Promise.resolve(), finished: Promise.resolve() };
  });
  doc.startViewTransition = start;
  const animate = vi.fn();
  root.animate = animate as unknown as typeof root.animate;
  return { start, animate };
}

beforeEach(() => {
  window.localStorage.clear();
  resetThemeForTest();
  root.removeAttribute(THEME_ATTRIBUTE);
  root.removeAttribute(SITE_THEME_ATTRIBUTE);
  setMedia();
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  delete doc.startViewTransition;
  vi.restoreAllMocks();
});

describe("revealRadius", () => {
  it("menjangkau sudut layar terjauh dari titik asal", () => {
    expect(revealRadius({ x: 0, y: 0 }, 300, 400)).toBe(500);
    expect(revealRadius({ x: 300, y: 400 }, 300, 400)).toBe(500);
    // Dari tengah: setengah diagonal.
    expect(revealRadius({ x: 150, y: 200 }, 300, 400)).toBe(250);
  });
});

describe("changeThemePreference", () => {
  it("tanpa View Transitions: langsung berganti, tanpa animasi", () => {
    changeThemePreference("light");
    expect(readThemePreference()).toBe("light");
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("light");
  });

  it("lingkaran membesar dari titik klik di atas tampilan baru", async () => {
    const { start, animate } = mockViewTransition();
    window.innerWidth = 1000;
    window.innerHeight = 800;

    changeThemePreference("light", { x: 900, y: 40 });
    expect(start).toHaveBeenCalledTimes(1);
    // Atribut dipasang DI DALAM callback transisi (keadaan baru dipotret).
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("light");
    expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(true);

    await vi.waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
    const [frames, options] = animate.mock.calls[0];
    const r = revealRadius({ x: 900, y: 40 }, 1000, 800);
    expect(frames.clipPath).toEqual([
      "circle(0px at 900px 40px)",
      `circle(${r}px at 900px 40px)`,
    ]);
    expect(options.pseudoElement).toBe("::view-transition-new(root)");
    await vi.waitFor(() =>
      expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false),
    );
  });

  it("tampilan tidak berubah (Dark → System di perangkat gelap): tanpa animasi", () => {
    const { start } = mockViewTransition();
    changeThemePreference("dark");
    start.mockClear();

    changeThemePreference("system");
    expect(start).not.toHaveBeenCalled();
    expect(readThemePreference()).toBe("system");
  });

  it("gerak dikurangi: tanpa animasi", () => {
    setMedia({ reduced: true });
    const { start } = mockViewTransition();
    changeThemePreference("light");
    expect(start).not.toHaveBeenCalled();
    expect(root.getAttribute(SITE_THEME_ATTRIBUTE)).toBe("light");
  });

  it("di area kerja yang dipasang `data-theme`, bukan atribut situs", () => {
    window.history.pushState({}, "", "/admin");
    changeThemePreference("light");
    expect(root.getAttribute(THEME_ATTRIBUTE)).toBe("light");
    expect(root.hasAttribute(SITE_THEME_ATTRIBUTE)).toBe(false);
  });
});

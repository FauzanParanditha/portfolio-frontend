import {
  applyThemeForPath,
  readSystemPrefersLight,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
  type ThemePreference,
} from "@/lib/theme";

/** Kelas pada <html> selama animasi ganti tema (lihat globals.css). */
export const THEME_SWITCHING_CLASS = "theme-switching";
export const THEME_REVEAL_MS = 700;
const REVEAL_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";

export interface RevealOrigin {
  x: number;
  y: number;
}

/** Jari-jari lingkaran dari `origin` yang menutup sudut layar terjauh. */
export function revealRadius(
  { x, y }: RevealOrigin,
  width: number,
  height: number,
): number {
  return Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
}

/** Titik tengah sebuah elemen — asal lingkaran bila klik tidak punya koordinat. */
export function centerOf(el: Element): RevealOrigin {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// Transisi yang masih berjalan. Klik cepat berturut-turut memulai transisi
// baru sebelum yang lama selesai; kelasnya baru dicabut saat semuanya selesai.
let running = 0;

type StartViewTransition = (update: () => void) => {
  ready: Promise<void>;
  finished: Promise<void>;
};

/**
 * Ganti pilihan tema. Bila tampilan yang terlihat ikut berubah, tampilan baru
 * dibuka sebagai lingkaran yang membesar dari `origin` (biasanya titik klik)
 * memakai View Transitions API peramban.
 *
 * Tanpa animasi bila: peramban belum mendukung View Transitions, pengguna
 * meminta gerak dikurangi, atau tampilan tidak berubah (mis. Dark → System
 * saat perangkat memang gelap).
 *
 * Atribut tema dipasang LANGSUNG di dalam callback transisi, tidak menunggu
 * render React: peramban memotret keadaan baru tepat setelah callback selesai.
 * ThemeController memasang nilai yang sama lagi sesudahnya (idempoten).
 */
export function changeThemePreference(
  preference: ThemePreference,
  origin?: RevealOrigin,
): void {
  const update = () => {
    writeThemePreference(preference);
    applyThemeForPath(window.location.pathname);
  };

  const prefersLight = readSystemPrefersLight();
  const before = resolveTheme(readThemePreference(), prefersLight);
  const after = resolveTheme(preference, prefersLight);
  const start = (
    document as Document & { startViewTransition?: StartViewTransition }
  ).startViewTransition;
  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (before === after || typeof start !== "function" || reduced) {
    update();
    return;
  }

  const root = document.documentElement;
  const at = origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const radius = revealRadius(at, window.innerWidth, window.innerHeight);

  running += 1;
  root.classList.add(THEME_SWITCHING_CLASS);
  const transition = start.call(document, update);
  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${at.x}px ${at.y}px)`,
            `circle(${radius}px at ${at.x}px ${at.y}px)`,
          ],
        },
        {
          duration: THEME_REVEAL_MS,
          easing: REVEAL_EASING,
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    // Transisi dibatalkan (mis. tab disembunyikan): tema tetap sudah berganti.
    .catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => {
      running -= 1;
      if (running === 0) root.classList.remove(THEME_SWITCHING_CLASS);
    });
}

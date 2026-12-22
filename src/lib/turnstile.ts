import axios from "axios";

/**
 * Cloudflare Turnstile (captcha tak terlihat) untuk form kontak, login, dan
 * lupa kata sandi. Backend memverifikasi tokennya (field body
 * `turnstileToken`, lihat docs/API-CONTRACT.md backend, ADR-017).
 *
 * Site key kosong = captcha mati: form mengirim seperti biasa tanpa token.
 * Nama env ditulis utuh supaya di-inline saat build.
 */
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

/** Action per form; harus sama dengan yang dicocokkan backend. */
export type TurnstileAction = "contact" | "login" | "forgot-password";

export const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Bagian API `window.turnstile` yang dipakai di sini. */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

export interface TurnstileRenderOptions {
  sitekey: string;
  action: TurnstileAction;
  /** "execute" = tantangan baru berjalan saat execute() dipanggil. */
  execution: "execute";
  /** Widget hanya tampil bila pengunjung memang perlu berinteraksi. */
  appearance: "interaction-only";
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Galat di sisi peramban: skrip tidak termuat, tantangan gagal, atau waktu habis. */
export class TurnstileError extends Error {
  constructor(readonly reason: "load" | "challenge" | "timeout") {
    super(`turnstile: ${reason}`);
    this.name = "TurnstileError";
  }
}

let loading: Promise<TurnstileApi> | null = null;

/** Muat skrip Turnstile sekali saja untuk seluruh halaman. */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new TurnstileError("load"));
  }
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;

  loading = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new TurnstileError("load"));
    };
    script.onerror = () => reject(new TurnstileError("load"));
    document.head.appendChild(script);
  }).catch((err: unknown) => {
    // Gagal termuat (jaringan, pemblokir konten): boleh dicoba lagi nanti.
    loading = null;
    throw err;
  });
  return loading;
}

/** Hanya untuk test: lupakan skrip yang sedang/sudah dimuat. */
export function resetTurnstileLoaderForTests() {
  loading = null;
}

/**
 * Pesan untuk kegagalan captcha, di sisi peramban maupun dari backend.
 * `null` = bukan galat captcha; pemanggil menangani dengan caranya sendiri.
 */
export function captchaErrorMessage(err: unknown): string | null {
  if (err instanceof TurnstileError) {
    return err.reason === "load"
      ? "The security check could not load. Check your connection or turn off content blockers for this site, then try again."
      : "The security check did not finish. Please try again.";
  }
  if (!axios.isAxiosError(err) || !err.response) return null;

  const body = err.response.data as
    { error?: { message?: string } } | undefined;
  const message = body?.error?.message ?? "";
  if (!/captcha/i.test(message)) return null;

  return err.response.status === 503
    ? "The security check is unavailable right now. Please try again in a moment."
    : "The security check failed. Please try again.";
}

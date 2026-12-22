"use client";

import {
  TURNSTILE_SITE_KEY,
  TurnstileError,
  loadTurnstile,
  type TurnstileAction,
  type TurnstileApi,
} from "@/lib/turnstile";
import { useCallback, useEffect, useRef } from "react";

/** Batas menunggu token; cukup untuk tantangan interaktif yang jarang muncul. */
export const TURNSTILE_TIMEOUT_MS = 120_000;

type Pending = {
  resolve: (token: string) => void;
  reject: (err: TurnstileError) => void;
  timer: ReturnType<typeof setTimeout>;
};

/**
 * Captcha Turnstile tak terlihat untuk satu form.
 *
 * - `container` (callback ref) dipasang pada `<div>` di dalam form; widget
 *   hanya tampil di sana bila Cloudflare meminta pengunjung berinteraksi.
 * - `prepare()` memuat skrip lebih awal (mis. saat form pertama kali difokus),
 *   supaya kiriman tidak menunggu skrip.
 * - `getToken()` menjalankan tantangan dan mengembalikan token baru (token
 *   sekali pakai). `undefined` bila captcha mati (site key kosong). Melempar
 *   TurnstileError bila skrip tidak termuat, tantangan gagal, atau waktu habis.
 */
export function useTurnstile(
  action: TurnstileAction,
  siteKey: string = TURNSTILE_SITE_KEY,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<string | null>(null);
  const apiRef = useRef<TurnstileApi | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  // Token pertama datang dari render(); berikutnya butuh reset() dulu.
  const usedRef = useRef(false);

  const settle = useCallback(
    (outcome: { token: string } | { error: TurnstileError }) => {
      const pending = pendingRef.current;
      if (!pending) return;
      pendingRef.current = null;
      clearTimeout(pending.timer);
      if ("token" in outcome) pending.resolve(outcome.token);
      else pending.reject(outcome.error);
    },
    [],
  );

  // Widget hidup selama elemennya: bila <div> dilepas (form diganti pesan
  // sukses, unmount), widget lama dibuang supaya tidak ada execute() ke widget
  // yang elemennya sudah hilang. Render berikutnya membuat widget baru.
  const container = useCallback(
    (el: HTMLDivElement | null) => {
      if (containerRef.current === el) return;
      containerRef.current = el;
      if (!widgetRef.current) return;
      settle({ error: new TurnstileError("challenge") });
      apiRef.current?.remove(widgetRef.current);
      widgetRef.current = null;
      usedRef.current = false;
    },
    [settle],
  );

  const ensureWidget = useCallback(async (): Promise<TurnstileApi> => {
    const api = await loadTurnstile();
    apiRef.current = api;
    if (!widgetRef.current && containerRef.current) {
      widgetRef.current = api.render(containerRef.current, {
        sitekey: siteKey,
        action,
        execution: "execute",
        appearance: "interaction-only",
        callback: (token) => settle({ token }),
        "error-callback": () =>
          settle({ error: new TurnstileError("challenge") }),
        "expired-callback": () =>
          settle({ error: new TurnstileError("timeout") }),
      });
    }
    return api;
  }, [action, siteKey, settle]);

  const prepare = useCallback(() => {
    if (!siteKey) return;
    // Galat dimunculkan lagi oleh getToken() saat form dikirim.
    ensureWidget().catch(() => {});
  }, [ensureWidget, siteKey]);

  const getToken = useCallback(async (): Promise<string | undefined> => {
    if (!siteKey) return undefined;
    const api = await ensureWidget();
    const widgetId = widgetRef.current;
    if (!widgetId) throw new TurnstileError("load");

    // Permintaan sebelumnya yang belum selesai tidak dipakai lagi.
    settle({ error: new TurnstileError("challenge") });

    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(
        () => settle({ error: new TurnstileError("timeout") }),
        TURNSTILE_TIMEOUT_MS,
      );
      pendingRef.current = { resolve, reject, timer };
      if (usedRef.current) api.reset(widgetId);
      usedRef.current = true;
      api.execute(widgetId);
    });
  }, [ensureWidget, settle, siteKey]);

  // Unmount: lepaskan pemanggil yang masih menunggu token. Widget biasanya
  // sudah dibuang callback ref di atas; ini jaring pengaman yang idempoten.
  useEffect(
    () => () => {
      settle({ error: new TurnstileError("challenge") });
      if (widgetRef.current) apiRef.current?.remove(widgetRef.current);
      widgetRef.current = null;
    },
    [settle],
  );

  return { container, prepare, getToken, enabled: siteKey !== "" };
}

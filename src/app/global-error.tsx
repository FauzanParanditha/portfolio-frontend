"use client"; // Error boundary wajib komponen klien.

import { describeError } from "@/lib/errorInfo";
import {
  isThemedPath,
  readSystemPrefersLight,
  readThemePreference,
  resolveTheme,
  THEME_ATTRIBUTE,
  type ResolvedTheme,
} from "@/lib/theme";
import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Gaya ditulis di sini, bukan dari globals.css: `global-error` MENGGANTIKAN
 * root layout, jadi stylesheet, font, dan atribut tema situs tidak ikut.
 * Warnanya menyalin token tema (gelap bawaan; terang/gelap area kerja).
 */
const CSS = `
:root { color-scheme: dark; --bg: #000; --fg: #fff; --muted: #a6a6a6; --line: #333; --card: #080808; --btn: #fff; --btn-fg: #000; }
:root[${THEME_ATTRIBUTE}=dark] { --bg: #09090b; --fg: #fafafa; --muted: #a5a5b0; --line: #313135; --card: #111113; --btn: #fafafa; --btn-fg: #18181b; }
:root[${THEME_ATTRIBUTE}=light] { color-scheme: light; --bg: #f4f4f5; --fg: #09090b; --muted: #58585f; --line: #d3d3d9; --card: #fff; --btn: #18181b; --btn-fg: #fafafa; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 24px 16px; background: var(--bg); color: var(--fg); font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; -webkit-font-smoothing: antialiased; }
main { width: 100%; max-width: 28rem; }
.mark { width: 44px; height: 44px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 20px; font-weight: 600; }
.label { margin: 24px 0 8px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; }
h1 { margin: 0; font-size: 24px; line-height: 1.25; font-weight: 600; letter-spacing: -0.015em; outline: none; }
p { margin: 8px 0 0; color: var(--muted); font-size: 14px; line-height: 1.6; }
.actions { margin-top: 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; }
button { min-height: 44px; padding: 0 18px; border: 0; border-radius: 8px; background: var(--btn); color: var(--btn-fg); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
a { min-height: 44px; display: inline-flex; align-items: center; color: var(--muted); font-size: 14px; text-underline-offset: 4px; }
a:hover { color: var(--fg); }
button:focus-visible, a:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
.ref { margin-top: 24px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; word-break: break-all; }
`;

const subscribe = () => () => {};
const clientTheme = (): ResolvedTheme | null =>
  isThemedPath(window.location.pathname)
    ? resolveTheme(readThemePreference(), readSystemPrefersLight())
    : null;
const serverTheme = () => null;

/**
 * Galat di root layout itu sendiri — pengaman terakhir. Harus merender <html>
 * dan <body> sendiri, dan sengaja tidak bergantung pada komponen lain: apa pun
 * yang diimpor di sini bisa jadi justru penyebab galatnya.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  // Tema dibaca sesudah hidrasi (server tidak tahu pilihan pengguna).
  const theme = useSyncExternalStore(subscribe, clientTheme, serverTheme);
  const { digest } = describeError(error);

  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error(error);
    // Seluruh dokumen baru saja diganti: pindahkan fokus ke judul supaya
    // pembaca layar membacakan apa yang terjadi.
    titleRef.current?.focus();
  }, [error]);

  return (
    <html lang="en" {...(theme ? { [THEME_ATTRIBUTE]: theme } : {})}>
      <head>
        <title>Something went wrong</title>
        <style>{CSS}</style>
      </head>
      <body>
        <main>
          <div className="mark" aria-hidden="true">
            !
          </div>
          <p className="label">Error</p>
          <h1 ref={titleRef} tabIndex={-1}>
            The site couldn&apos;t load
          </h1>
          <p>
            Something went wrong on our side. Trying again usually fixes it.
          </p>
          <div className="actions">
            <button type="button" onClick={() => retry()}>
              Try again
            </button>
            {/* <a> biasa, bukan <Link>: muat ulang penuh adalah jalan keluar
                paling andal ketika root layout sendiri yang gagal. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Back to home</a>
          </div>
          {digest ? <p className="ref">Reference: {digest}</p> : null}
        </main>
      </body>
    </html>
  );
}

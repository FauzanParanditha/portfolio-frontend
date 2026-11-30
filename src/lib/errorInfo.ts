/**
 * Yang layak ditampilkan dari sebuah galat yang tertangkap error boundary.
 *
 * Next meneruskan nilai yang dilempar apa adanya — tidak dijamin objek
 * `Error`. Untuk galat dari server, Next produksi mengganti pesannya dengan
 * teks umum dan menyertakan `digest`: kode yang bisa dicocokkan dengan log
 * server tanpa membocorkan isi galat ke peramban.
 */
export type ErrorInfo = { message: string | null; digest: string | null };

const MAX_MESSAGE = 300;

export function describeError(error: unknown): ErrorInfo {
  // `throw { message: "…" }` (objek biasa) juga terjadi, mis. dari pustaka.
  const dariObjek =
    typeof error === "object" && error !== null && "message" in error
      ? (error as { message?: unknown }).message
      : undefined;
  const raw =
    typeof error === "string"
      ? error
      : typeof dariObjek === "string"
        ? dariObjek
        : "";
  const message = raw.trim();

  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? (error as { digest?: unknown }).digest
      : undefined;

  return {
    message: message
      ? message.length > MAX_MESSAGE
        ? message.slice(0, MAX_MESSAGE) + "…"
        : message
      : null,
    digest: typeof digest === "string" && digest ? digest : null,
  };
}

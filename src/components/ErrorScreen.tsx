import { BrandMark } from "@/components/BrandMark";
import type { ErrorInfo } from "@/lib/errorInfo";
import { cn } from "@/lib/utils";
import { ChevronDown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode, Ref } from "react";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Tautan sekunder di samping tombol utama layar galat. */
export const errorLinkClass = `text-muted-foreground hover:text-foreground flex min-h-11 items-center rounded-sm text-sm underline underline-offset-4 transition-colors ${focusRing}`;

/**
 * Isi layar galat / "tidak ditemukan": apa yang terjadi, lalu jalan keluarnya.
 * Menggantikan layar bawaan Next ("This page couldn't load"), yang tidak
 * mengikuti tampilan situs dan tidak menawarkan apa pun selain muat ulang.
 *
 * Semua warna dari token tema: gelap di halaman publik, mengikuti pilihan
 * terang/gelap/sistem di area kerja.
 */
export function ErrorMessage({
  icon: Icon,
  label,
  title,
  description,
  actions,
  children,
  titleRef,
}: {
  icon: LucideIcon;
  /** Label kecil di atas judul, mis. "Error" atau "404". */
  label: string;
  title: string;
  description: ReactNode;
  actions: ReactNode;
  /** Rincian tambahan di bawah tombol (mis. `ErrorDetails`). */
  children?: ReactNode;
  /** Judul bisa difokus: dipakai error boundary untuk memindahkan fokus. */
  titleRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="w-full max-w-md space-y-6">
      <div className="border-border bg-card text-muted-foreground flex size-11 items-center justify-center rounded-xl border">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <div className="space-y-2">
        <p className="text-muted-foreground font-mono text-[11px] tracking-[0.2em] uppercase">
          {label}
        </p>
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-balance outline-hidden"
        >
          {title}
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {description}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {actions}
      </div>
      {children}
    </div>
  );
}

/**
 * Rincian teknis, tertutup sampai diminta. `message` hanya diisi di area admin
 * (pemilik situs sendiri yang melihatnya); halaman publik cukup `digest`.
 */
export function ErrorDetails({ message, digest }: ErrorInfo) {
  if (!message && !digest) return null;
  return (
    <details className="border-border bg-card group rounded-lg border text-sm">
      <summary
        className={`text-muted-foreground hover:text-foreground flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 transition-colors [&::-webkit-details-marker]:hidden ${focusRing}`}
      >
        Technical details
        {/* `flex` pada <summary> menghilangkan segitiga bawaan peramban:
            penanda buka/tutup digambar sendiri. */}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <dl className="border-border space-y-3 border-t px-3 py-3 font-mono text-xs">
        {message ? (
          <div className="space-y-1">
            <dt className="text-muted-foreground">Message</dt>
            <dd className="break-words">{message}</dd>
          </div>
        ) : null}
        {digest ? (
          <div className="space-y-1">
            <dt className="text-muted-foreground">Reference</dt>
            <dd className="break-all">{digest}</dd>
          </div>
        ) : null}
      </dl>
    </details>
  );
}

/**
 * Layar penuh dengan tanda merek di atas: untuk galat di luar kerangka admin.
 *
 * `site`: galat di halaman publik — dibungkus `.site` (palet krem & bara,
 * huruf Outfit) dengan cahaya bara di belakang isi, supaya layar galat tidak
 * tampak berasal dari aplikasi lain. Tanpa `site` (/auth, kerangka admin)
 * warnanya mengikuti tema area kerja seperti sebelumnya.
 */
export function ErrorPage({
  children,
  site = false,
}: {
  children: ReactNode;
  site?: boolean;
}) {
  return (
    <div
      className={cn(
        "bg-background text-foreground flex min-h-dvh flex-col",
        site && "site relative overflow-hidden",
      )}
    >
      {site ? (
        <div
          aria-hidden="true"
          className="ember-fluid pointer-events-none absolute -right-32 -bottom-40 size-[28rem] rounded-full opacity-60 blur-3xl sm:size-[40rem]"
        />
      ) : null}
      <header className="relative px-4 py-4 sm:px-6">
        <Link
          href="/"
          className={`inline-flex min-h-11 items-center gap-2.5 rounded-sm ${focusRing}`}
        >
          <BrandMark className="size-7" />
          <span
            className={cn(
              "text-sm font-semibold tracking-tight",
              site && "text-base normal-case",
            )}
          >
            {site ? "Paranditha" : "PARANDITHA"}
          </span>
        </Link>
      </header>
      <main className="relative flex flex-1 items-center justify-center px-4 pt-6 pb-24">
        {children}
      </main>
    </div>
  );
}

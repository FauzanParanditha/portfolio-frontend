import {
  coverVariant,
  hash,
  monogram,
  type Tone,
  TONES,
} from "@/lib/coverStyle";
import { canOptimizeImage } from "@/lib/imageHosts";
import { safeImageSrc } from "@/lib/safeUrl";
import { cn } from "@/lib/utils";
import Image from "next/image";
import type { CSSProperties } from "react";

/**
 * Sampul proyek. Komponen SERVER.
 *
 * Bila proyek punya cover yang aman, itulah yang tampil. Bila tidak — dan
 * kebanyakan proyek internal memang tidak punya tangkapan layar yang boleh
 * dipamerkan — sampulnya digambar dari data proyek itu sendiri: kategori,
 * monogram nama, dan teknologinya. Tidak ada foto stok yang berpura-pura
 * menjadi tangkapan layar proyek.
 *
 * Supaya kartu yang berdampingan tidak kembar, sampul cadangan punya empat
 * TATA LETAK (monogram di sudut, monogram raksasa yang terpotong tepi, cincin,
 * tumpukan teknologi) dan empat NADA permukaan (tinta, bara, pasir, karat).
 * Keduanya dipilih dari hash slug, jadi satu proyek berpenampilan sama di
 * beranda, indeks, dan halaman detailnya.
 *
 * Ukuran huruf memakai satuan kontainer (`cqw`): sampul yang sama tetap
 * seimbang di kartu kecil indeks maupun di banner halaman detail.
 *
 * Mengisi pembungkusnya (`absolute inset-0`): induknya wajib `relative` dan
 * punya rasio/tinggi sendiri.
 */
export function ProjectCover({
  title,
  slug,
  category,
  tags,
  src,
  sizes,
  priority,
  className,
  alt,
}: {
  /** Teks alt cover sungguhan; `""` bila judulnya sudah dibaca di dekatnya. */
  alt?: string;
  title: string;
  slug: string;
  category?: string;
  tags: string[];
  src?: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const url = safeImageSrc(src);
  const { layout, tone } = coverVariant(slug, tags.length);
  const t = TONES[tone];
  const mark = monogram(title);
  const label = category || "Project";

  return (
    <div
      data-layout={layout}
      data-tone={tone}
      className={cn(
        // `site-fixed`: sampul berlaku seperti gambar — palet aslinya tetap di
        // tema gelap situs (latar nada memakai hex tetap, teksnya token).
        "site-fixed grain @container absolute inset-0 overflow-hidden select-none [--ci:clamp(0.75rem,5.5cqw,2.5rem)]",
        t.surface,
        className,
      )}
      style={{ backgroundImage: t.background(hash(slug)) }}
    >
      {/* Sampul gambar dari data proyek. Selalu dirender, juga di bawah cover
          sungguhan: bila gambar gagal dimuat (berkas hilang, jaringan), yang
          tampil adalah sampul ini, bukan kotak kosong. */}
      <div aria-hidden="true" className="absolute inset-0">
        {layout === "corner" ? (
          <Corner t={t} mark={mark} label={label} tags={tags} />
        ) : layout === "bleed" ? (
          <Bleed t={t} mark={mark} label={label} tags={tags} />
        ) : layout === "rings" ? (
          <Rings t={t} mark={mark} label={label} tags={tags} />
        ) : (
          <Stack t={t} mark={mark} label={label} tags={tags} />
        )}
      </div>

      {url ? (
        <Image
          src={url}
          // Teks alt transparan: bila gambar gagal, peramban tidak
          // menggambar teks alt di atas sampul cadangan.
          alt={alt ?? title}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={!canOptimizeImage(url)}
          className="object-cover text-transparent"
        />
      ) : null}
    </div>
  );
}

interface PartProps {
  t: Tone;
  mark: string;
  label: string;
  tags: string[];
}

/**
 * Label kecil (kategori, teknologi) disembunyikan di sampul mungil (< 13rem,
 * mis. thumbnail di hero ponsel): di sana label 11px bertabrakan dengan
 * monogram, dan namanya sudah ditulis di samping sampul.
 */
const SMALL_HIDE = "@max-[13rem]:hidden";

/** Baris atas yang sama untuk semua tata letak: kategori + titik aksen. */
function TopRow({
  t,
  label,
  dot = true,
}: {
  t: Tone;
  label: string;
  dot?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 font-mono text-[11px] tracking-[0.18em] uppercase",
        SMALL_HIDE,
      )}
    >
      <span className="truncate whitespace-nowrap">{label}</span>
      {dot ? <span className={cn("size-2 rounded-full", t.dot)} /> : null}
    </div>
  );
}

/** Ukuran monogram (dalam cqw) menurut jumlah hurufnya. */
function markSize(mark: string, base: number): CSSProperties {
  const scale =
    mark.length <= 2
      ? 1
      : mark.length === 3
        ? 0.74
        : mark.length === 4
          ? 0.6
          : 0.46;
  return { fontSize: `${(base * scale).toFixed(1)}cqw` };
}

/** Kisi tipis; warnanya mengikuti nada. */
function gridStyle(t: Tone, step = 48): CSSProperties {
  return {
    backgroundImage: `linear-gradient(to right, rgba(${t.line},.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(${t.line},.09) 1px, transparent 1px)`,
    backgroundSize: `${step}px ${step}px`,
  };
}

/** Monogram besar di sudut kanan bawah, daftar teknologi di kiri. */
function Corner({ t, mark, label, tags }: PartProps) {
  return (
    <>
      <div className="absolute inset-0" style={gridStyle(t)} />
      <div className="absolute inset-0 flex flex-col justify-between p-[var(--ci)]">
        <TopRow t={t} label={label} />
        <div className="flex items-end justify-between gap-6">
          <ul
            className={cn(
              "hidden min-w-0 flex-col gap-1 font-mono text-[11px] tracking-[0.12em] uppercase @sm:flex",
              t.sub,
            )}
          >
            {tags.slice(0, 4).map((tag) => (
              <li key={tag} className="truncate">
                {tag}
              </li>
            ))}
          </ul>
          <span
            className={cn(
              "ml-auto leading-[0.8] font-semibold tracking-[-0.06em] whitespace-nowrap",
              t.mark,
            )}
            style={markSize(mark, 24)}
          >
            {mark}
          </span>
        </div>
      </div>
    </>
  );
}

/**
 * Monogram raksasa di kiri atas — DI DALAM kartu, dengan inset yang sama
 * dengan label lain (`--ci`), dan diperkecil menurut jumlah hurufnya supaya
 * selalu utuh (lebar ≈ 0,6 em per huruf, dibatasi 84% lebar kartu).
 * Teknologi sebaris di bawah.
 */
function Bleed({ t, mark, label, tags }: PartProps) {
  return (
    <>
      <span
        className={cn(
          "absolute top-[var(--ci)] left-[var(--ci)] leading-[0.82] font-semibold tracking-[-0.06em] whitespace-nowrap",
          t.mark,
        )}
        style={{ fontSize: giantSize(mark) }}
      >
        {mark}
      </span>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-[var(--ci)]">
        <div className={cn("min-w-0", SMALL_HIDE)}>
          <span className="font-mono text-[11px] tracking-[0.18em] whitespace-nowrap uppercase">
            {label}
          </span>
          {tags.length > 0 ? (
            <p
              className={cn(
                "mt-2 hidden truncate font-mono text-[11px] tracking-[0.12em] uppercase @sm:block",
                t.sub,
              )}
            >
              {tags.slice(0, 5).join("  /  ")}
            </p>
          ) : null}
        </div>
        <span className={cn("size-2 shrink-0 rounded-full", t.dot)} />
      </div>
    </>
  );
}

/**
 * Ukuran monogram raksasa (cqw): maksimal 34cqw, dan cukup kecil agar
 * `n` huruf (≈ 0,6 em per huruf) muat dalam 84cqw. Dipakai juga sebagai
 * acuan oleh tekstur Canvas2D (coverTexture.ts) yang mengukur langsung.
 */
export function giantSize(mark: string): string {
  const n = Math.max(1, mark.length);
  return `${Math.min(34, 84 / (0.6 * n)).toFixed(1)}cqw`;
}

/** Cincin konsentris di kanan dengan monogram di cakram pusatnya. */
function Rings({ t, mark, label, tags }: PartProps) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `repeating-radial-gradient(circle at 70% 58%, transparent 0 2.6cqw, rgba(${t.line},.14) 2.6cqw calc(2.6cqw + 1px))`,
        }}
      />
      <div
        className={cn(
          "absolute top-[58%] left-[70%] flex aspect-square w-[34cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-[0_30px_60px_-30px_rgba(22,12,7,0.6)]",
          t.disc,
        )}
      >
        <span
          className="leading-none font-semibold tracking-[-0.06em] whitespace-nowrap"
          style={markSize(mark, 13)}
        >
          {mark}
        </span>
      </div>
      <div className="absolute inset-0 flex flex-col justify-between p-[var(--ci)]">
        <TopRow t={t} label={label} dot={false} />
        <ul
          className={cn(
            "hidden max-w-[40%] flex-col gap-1 font-mono text-[11px] tracking-[0.12em] uppercase @sm:flex",
            t.sub,
          )}
        >
          {tags.slice(0, 4).map((tag) => (
            <li key={tag} className="truncate">
              {tag}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** Teknologi ditumpuk sebagai baris huruf besar; monogram di lencana. */
function Stack({ t, mark, label, tags }: PartProps) {
  return (
    <>
      <div className="absolute inset-0" style={gridStyle(t, 64)} />
      <div className="absolute inset-0 flex flex-col justify-between p-[var(--ci)]">
        <div className="flex items-start justify-between gap-4">
          <span
            className={cn(
              "font-mono text-[11px] tracking-[0.18em] whitespace-nowrap uppercase",
              SMALL_HIDE,
            )}
          >
            {label}
          </span>
          <span
            className={cn(
              "rounded-full px-[0.7em] py-[0.25em] font-semibold tracking-[-0.04em] whitespace-nowrap",
              t.disc,
            )}
            style={{ fontSize: "max(0.9rem, 3.6cqw)" }}
          >
            {mark}
          </span>
        </div>
        <ul className="flex flex-col">
          {tags.slice(0, 3).map((tag, i) => (
            <li
              key={tag}
              className={cn(
                "truncate leading-[0.98] font-semibold tracking-[-0.05em]",
                i === 1 && "opacity-55",
              )}
              style={{ fontSize: "9cqw" }}
            >
              {tag}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

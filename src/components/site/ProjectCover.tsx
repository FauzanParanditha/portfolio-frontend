import { canOptimizeImage } from "@/lib/imageHosts";
import { safeImageSrc } from "@/lib/safeUrl";
import { cn } from "@/lib/utils";
import Image from "next/image";

/**
 * Sampul proyek. Komponen SERVER.
 *
 * Bila proyek punya cover yang aman, itulah yang tampil. Bila tidak — dan
 * kebanyakan proyek internal memang tidak punya tangkapan layar yang boleh
 * dipamerkan — sampulnya digambar dari data proyek itu sendiri: kategori,
 * monogram judul, dan teknologinya, di atas cahaya bara yang posisinya
 * diturunkan dari slug. Tidak ada foto stok yang berpura-pura menjadi
 * tangkapan layar proyek.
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
  const seed = hash(slug);
  // Empat letak cahaya; dipilih dari slug supaya tiap proyek konsisten di
  // semua halaman, tetapi kartu yang berdampingan tidak kembar.
  const glow = GLOWS[seed % GLOWS.length];

  return (
    <div
      className={cn(
        "bg-ink grain absolute inset-0 overflow-hidden select-none",
        className,
      )}
      style={{ backgroundImage: glow }}
    >
      {/* Sampul gambar dari data proyek. Selalu dirender, juga di bawah cover
          sungguhan: bila gambar gagal dimuat (berkas hilang, jaringan), yang
          tampil adalah sampul ini, bukan kotak kosong. */}
      <div aria-hidden="true">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #f7f2ea 1px, transparent 1px), linear-gradient(to bottom, #f7f2ea 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="text-cream/90 absolute inset-0 flex flex-col justify-between p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4 font-mono text-[11px] tracking-[0.18em] uppercase">
            <span>{category || "Project"}</span>
            <span className="bg-ember size-2 rounded-full" />
          </div>
          <div className="flex items-end justify-between gap-6">
            <ul className="text-cream/70 hidden min-w-0 flex-col gap-1 font-mono text-[11px] tracking-[0.12em] uppercase sm:flex">
              {tags.slice(0, 4).map((tag) => (
                <li key={tag} className="truncate">
                  {tag}
                </li>
              ))}
            </ul>
            <span className="from-peach via-ember-hot to-ember ml-auto bg-gradient-to-br bg-clip-text text-[clamp(4.5rem,11vw,9rem)] leading-[0.8] font-semibold tracking-[-0.06em] text-transparent">
              {monogram(title)}
            </span>
          </div>
        </div>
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

const GLOWS = [
  "radial-gradient(70% 70% at 90% 100%, rgba(255,90,31,.55), transparent 70%), radial-gradient(50% 60% at 0% 0%, rgba(122,40,8,.7), transparent 70%)",
  "radial-gradient(70% 80% at 10% 100%, rgba(255,90,31,.5), transparent 70%), radial-gradient(60% 50% at 100% 0%, rgba(255,201,163,.18), transparent 70%)",
  "radial-gradient(80% 60% at 50% 120%, rgba(255,125,58,.55), transparent 70%), radial-gradient(40% 60% at 100% 30%, rgba(122,40,8,.8), transparent 70%)",
  "radial-gradient(60% 70% at 100% 0%, rgba(255,90,31,.45), transparent 70%), radial-gradient(70% 70% at 0% 100%, rgba(122,40,8,.75), transparent 70%)",
];

/** Hash string sederhana (djb2): cukup untuk memilih varian, bukan keamanan. */
function hash(value: string): number {
  let h = 5381;
  for (let i = 0; i < value.length; i++) h = (h * 33) ^ value.charCodeAt(i);
  return Math.abs(h);
}

/**
 * Dua huruf dari judul: awal kata pertama dan kedua yang dimulai huruf/angka.
 * ".id Registry Meeting 2026" → "IR"; "Payhub — Payment Aggregator" → "PP".
 */
export function monogram(title: string): string {
  const words = title
    .split(/[\s—–-]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

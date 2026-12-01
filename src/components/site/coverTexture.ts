import { coverVariant, monogram } from "@/components/site/ProjectCover";

/**
 * Sampul cadangan Ember digambar ke Canvas2D — tekstur carousel WebGL untuk
 * proyek tanpa gambar, atau bila gambarnya gagal dimuat. Varian (tata letak +
 * nada) diambil dari `coverVariant`, jadi sama dengan sampul DOM di halaman
 * lain: satu proyek berpenampilan sama di mana pun.
 */

export interface TextureItem {
  slug: string;
  title: string;
  category?: string;
  tags: string[];
}

interface ToneSpec {
  /** Warna dasar (juga dipakai sebagai warna kartu sebelum tekstur siap). */
  base: string;
  glows: [string, number, number, number][];
  mark: string | [string, string];
  sub: string;
  line: string;
  disc: string;
  discText: string;
}

/** Mengikuti TONES di ProjectCover; nilai rgba disalin dari kelas Tailwind-nya. */
export const TONE_SPECS: Record<string, ToneSpec> = {
  ink: {
    base: "#160c07",
    glows: [
      ["rgba(255,90,31,0.55)", 0.9, 1, 0.75],
      ["rgba(122,40,8,0.7)", 0, 0, 0.6],
    ],
    mark: ["#ffc9a3", "#ff5a1f"],
    sub: "rgba(247,242,234,0.7)",
    line: "rgba(247,242,234,0.09)",
    disc: "#ff5a1f",
    discText: "#160c07",
  },
  ember: {
    base: "#ff5a1f",
    glows: [
      ["#ffc9a3", 0.2, 0.1, 0.65],
      ["#7a2808", 0.85, 1, 0.75],
    ],
    mark: "#160c07",
    sub: "rgba(22,12,7,0.75)",
    line: "rgba(22,12,7,0.09)",
    disc: "#160c07",
    discText: "#ff7d3a",
  },
  sand: {
    base: "#efe6da",
    glows: [["rgba(255,90,31,0.28)", 1, 1, 0.75]],
    mark: "#a63a0a",
    sub: "#6b5d54",
    line: "rgba(22,12,7,0.09)",
    disc: "#160c07",
    discText: "#f7f2ea",
  },
  rust: {
    base: "#3a1305",
    glows: [
      ["rgba(255,125,58,0.55)", 0.9, 0, 0.7],
      ["#7a2808", 0.1, 0.2, 0.8],
    ],
    mark: "#ffc9a3",
    sub: "rgba(247,242,234,0.75)",
    line: "rgba(247,242,234,0.09)",
    disc: "#f7f2ea",
    discText: "#7a2808",
  },
};

/** Warna dasar nada proyek (RGB 0…1) — warna kartu sebelum teksturnya siap. */
export function toneRgb(item: TextureItem): [number, number, number] {
  const hex = TONE_SPECS[coverVariant(item.slug, item.tags.length).tone].base;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Gambar sampul cadangan ke kanvas baru berukuran `w` × `h`. */
export function drawCoverTexture(
  item: TextureItem,
  w: number,
  h: number,
  fontFamily: string,
  monoFamily: string,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return c;
  const { layout, tone } = coverVariant(item.slug, item.tags.length);
  const t = TONE_SPECS[tone];
  const mark = monogram(item.title);
  const label = (item.category || "Project").toUpperCase();
  // Inset seragam untuk semua elemen. Sedikit lebih besar dari sampul DOM
  // (5,5cqw) karena tekstur diregangkan dan ditekuk di kartu samping.
  const pad = w * 0.065;

  g.fillStyle = t.base;
  g.fillRect(0, 0, w, h);
  for (const [color, cx, cy, r] of t.glows) {
    const grad = g.createRadialGradient(
      cx * w,
      cy * h,
      0,
      cx * w,
      cy * h,
      r * Math.max(w, h),
    );
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }

  const markFill = (x0: number, y0: number, x1: number, y1: number) => {
    if (typeof t.mark === "string") return t.mark;
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, t.mark[0]);
    grad.addColorStop(1, t.mark[1]);
    return grad;
  };
  const markFont = (px: number) => `600 ${Math.round(px)}px ${fontFamily}`;
  // Ukuran monogram menyusut untuk monogram panjang (sama seperti DOM).
  const markScale =
    mark.length <= 2
      ? 1
      : mark.length === 3
        ? 0.74
        : mark.length === 4
          ? 0.6
          : 0.46;
  const mono = (px: number) => `500 ${Math.round(px)}px ${monoFamily}`;
  const small = w * 0.02;

  const grid = (step: number) => {
    g.strokeStyle = t.line;
    g.lineWidth = Math.max(1, w / 1000);
    g.beginPath();
    for (let x = step; x < w; x += step) {
      g.moveTo(x, 0);
      g.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      g.moveTo(0, y);
      g.lineTo(w, y);
    }
    g.stroke();
  };

  const topLabel = () => {
    g.fillStyle = t.sub;
    g.font = mono(small);
    g.textBaseline = "top";
    g.fillText(spaced(label), pad, pad);
    g.textBaseline = "alphabetic";
  };

  g.textBaseline = "alphabetic";
  if (layout === "corner") {
    grid(w * 0.083);
    topLabel();
    const size = w * 0.24 * markScale;
    g.font = markFont(size);
    g.textAlign = "right";
    g.fillStyle = markFill(w * 0.5, h * 0.5, w, h);
    g.fillText(mark, w - pad, h - pad);
    g.textAlign = "left";
    g.fillStyle = t.sub;
    g.font = mono(small);
    item.tags.slice(0, 4).forEach((tag, i, arr) => {
      fitText(
        g,
        spaced(tag.toUpperCase()),
        pad,
        h - pad - (arr.length - 1 - i) * small * 1.6,
        w * 0.42,
      );
    });
  } else if (layout === "bleed") {
    // Monogram raksasa DI DALAM kartu pada inset yang sama, diperkecil
    // sampai utuh: lebar ≤ lebar kartu − 2 inset, tinggi ≤ 45% kartu.
    let size = w * 0.34;
    g.font = markFont(size);
    const mw = g.measureText(mark).width;
    if (mw > w - 2 * pad) size *= (w - 2 * pad) / mw;
    size = Math.min(size, h * 0.62);
    g.font = markFont(size);
    g.textBaseline = "top";
    g.fillStyle = markFill(pad, pad, pad + w * 0.6, pad + size);
    // Huruf Outfit punya ruang di atas tinggi huruf kapital; geser naik
    // sedikit agar puncak hurufnya rata dengan inset.
    g.fillText(mark, pad, pad - size * 0.12);
    g.textBaseline = "alphabetic";
    g.fillStyle = t.sub;
    g.font = mono(small);
    g.fillText(spaced(label), pad, h - pad - small * 1.8);
    fitText(
      g,
      spaced(item.tags.slice(0, 5).join("  /  ").toUpperCase()),
      pad,
      h - pad,
      w - 2 * pad,
    );
  } else if (layout === "rings") {
    const cx = w * 0.7;
    const cy = h * 0.58;
    g.strokeStyle = t.line.replace("0.09", "0.16");
    g.lineWidth = Math.max(1, w / 900);
    for (let r = w * 0.026; r < w; r += w * 0.026) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    const disc = w * 0.17;
    g.fillStyle = t.disc;
    g.beginPath();
    g.arc(cx, cy, disc, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = t.discText;
    g.font = markFont(w * 0.13 * markScale);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(mark, cx, cy);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    topLabel();
    g.fillStyle = t.sub;
    g.font = mono(small);
    item.tags.slice(0, 4).forEach((tag, i, arr) => {
      fitText(
        g,
        spaced(tag.toUpperCase()),
        pad,
        h - pad - (arr.length - 1 - i) * small * 1.6,
        w * 0.42,
      );
    });
  } else {
    grid(w * 0.11);
    topLabel();
    // Lencana monogram di kanan atas.
    g.font = `600 ${Math.round(w * 0.036)}px ${fontFamily}`;
    const tw = g.measureText(mark).width;
    const bh = w * 0.06;
    const bw = tw + bh * 0.9;
    g.fillStyle = t.disc;
    roundRect(g, w - pad - bw, pad - bh * 0.15, bw, bh, bh / 2);
    g.fillStyle = t.discText;
    g.textBaseline = "middle";
    g.fillText(mark, w - pad - bw + bh * 0.45, pad - bh * 0.15 + bh / 2);
    g.textBaseline = "alphabetic";
    // Teknologi bertumpuk besar.
    const size = w * 0.09;
    g.font = `600 ${Math.round(size)}px ${fontFamily}`;
    const tags = item.tags.slice(0, 3);
    tags.forEach((tag, i) => {
      g.fillStyle = tone === "ink" || tone === "rust" ? "#f7f2ea" : "#160c07";
      g.globalAlpha = i === 1 ? 0.55 : 1;
      fitText(
        g,
        tag,
        pad,
        h - pad - (tags.length - 1 - i) * size * 0.98,
        w - 2 * pad,
      );
    });
    g.globalAlpha = 1;
  }
  return c;
}

/**
 * Tulis teks satu baris; bila lebih lebar dari `max`, dipotong dengan "…"
 * (seperti `truncate` di sampul DOM) — tidak pernah melewati inset.
 */
function fitText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  max: number,
) {
  if (g.measureText(text).width <= max) {
    g.fillText(text, x, y);
    return;
  }
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  g.fillText(`${t.trimEnd()}…`, x, y);
}

/** Jarak huruf lebar ala label mono di sampul DOM. */
function spaced(text: string): string {
  return text.split("").join(" ");
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fill();
}

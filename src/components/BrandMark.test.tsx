import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BRAND_MARK_RECTS, BrandMark } from "@/components/BrandMark";

const akar = join(__dirname, "..", "..");
const baca = (p: string) => readFileSync(join(akar, p), "utf8");

describe("BrandMark", () => {
  it("dekoratif: disembunyikan dari pembaca layar", () => {
    const { container } = render(<BrandMark />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
  });

  // Tanda di sidebar/halaman login dan favicon adalah gambar yang SAMA yang
  // ditulis di dua tempat. Test ini yang menahan keduanya agar tidak melenceng.
  it("bentuknya sama dengan favicon (src/app/icon.svg)", () => {
    const ikon = baca("src/app/icon.svg");
    for (const r of BRAND_MARK_RECTS) {
      const opasitas =
        "fillOpacity" in r
          ? ` fill-opacity="${String(r.fillOpacity).replace(/^0/, "")}"`
          : "";
      expect(ikon).toContain(
        `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="1" fill="${r.fill}"${opasitas}/>`,
      );
    }
    // Tidak ada bentuk lain di favicon selain latar + empat balok itu.
    expect(ikon.match(/<rect /g)).toHaveLength(BRAND_MARK_RECTS.length + 1);
  });
});

describe("ikon situs", () => {
  it("tidak lagi memakai aset bawaan Vercel/Next", () => {
    for (const sisa of [
      "public/vercel.svg",
      "public/next.svg",
      "public/file.svg",
      "public/globe.svg",
      "public/window.svg",
      // Rute ikon lama (monogram "P" lewat next/og): digantikan icon.svg.
      "src/app/icon.tsx",
    ]) {
      expect(existsSync(join(akar, sisa)), sisa).toBe(false);
    }
  });

  it("menyediakan ketiga bentuk ikon yang dicari peramban", () => {
    for (const berkas of [
      "src/app/icon.svg",
      "src/app/favicon.ico",
      "src/app/apple-icon.png",
    ]) {
      expect(existsSync(join(akar, berkas)), berkas).toBe(true);
    }
  });

  // favicon.ico bawaan create-next-app berukuran 25.931 byte (logo Vercel).
  // Peramban meminta /favicon.ico lebih dulu, jadi selama berkas itu ada,
  // ikon sendiri tidak pernah tampil. Berkas pengganti dibuat dari icon.svg:
  // tiga gambar PNG (16, 32, 48) di dalam satu ICO.
  it("favicon.ico adalah ICO berisi tiga ukuran, bukan berkas bawaan", () => {
    const ico = readFileSync(join(akar, "src/app/favicon.ico"));
    expect(ico.length).not.toBe(25931);
    expect(ico.readUInt16LE(0)).toBe(0); // dicadangkan
    expect(ico.readUInt16LE(2)).toBe(1); // jenis: ikon
    expect(ico.readUInt16LE(4)).toBe(3); // jumlah gambar
    const ukuran = [0, 1, 2].map((i) => ico.readUInt8(6 + i * 16));
    expect(ukuran).toEqual([16, 32, 48]);
  });
});

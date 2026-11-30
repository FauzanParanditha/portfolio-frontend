import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const akar = join(__dirname, "..", "..", "..");
const toast = readFileSync(join(akar, "src/components/ui/toast.tsx"), "utf8");
const css = readFileSync(join(akar, "src/app/globals.css"), "utf8");

describe("warna toast", () => {
  // Varian info/success/warning dulu memakai variabel yang tidak pernah
  // didefinisikan: deklarasinya gugur diam-diam dan toast tampil tanpa latar.
  // jsdom tidak menghitung CSS, jadi yang dijaga adalah sumbernya.
  it("setiap variabel --toast-* yang dipakai didefinisikan di globals.css", () => {
    const dipakai = [...new Set(toast.match(/--toast-[a-z]+/g) ?? [])];
    expect(dipakai.length).toBeGreaterThan(0);
    for (const v of dipakai) {
      expect(css, v).toMatch(new RegExp(`${v}:\\s*\\d`));
    }
  });

  // Toast melayang di atas isi halaman: latar status harus padat (dicampur ke
  // warna kartu), bukan warna beralfa yang membuat teks di belakangnya tembus.
  it("varian status berlatar padat", () => {
    expect(toast).not.toMatch(
      /"(destructive group )?bg-\[hsl\(var\(--[a-z-]+\)\/0\.\d+\)\]/,
    );
    expect(toast.match(/bg-\[color-mix\(in_oklab,/g)).toHaveLength(4);
  });

  it("tombol tutup mengikuti warna teks toast (dulu putih di atas toast putih)", () => {
    // Urutan kelas diatur formatter, jadi yang diperiksa isi blok tombol tutup.
    const awal = toast.indexOf("<ToastPrimitives.Close");
    const tutup = toast.slice(awal, toast.indexOf("toast-close", awal));
    expect(awal).toBeGreaterThan(-1);
    expect(tutup).toMatch(/\btext-current\b/);
    expect(tutup).not.toMatch(/text-foreground/);
  });
});

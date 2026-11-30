import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminError from "./admin/error";
import RootError from "./error";
import GlobalError from "./global-error";
import NotFound from "./not-found";

const galat = Object.assign(new Error("Too many re-renders."), {
  digest: "3141592653",
});

beforeEach(() => {
  // Error boundary mencatat galatnya; jangan mengotori keluaran test.
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("admin/error.tsx", () => {
  it("menjelaskan apa yang terjadi dan memindahkan fokus ke judul", () => {
    render(<AdminError error={galat} retry={vi.fn()} />);

    const judul = screen.getByRole("heading", {
      level: 1,
      name: "This page ran into a problem",
    });
    expect(judul).toHaveFocus();
    expect(console.error).toHaveBeenCalledWith(galat);
  });

  it("'Try again' memanggil retry (ambil ulang + render ulang), bukan muat ulang halaman", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    render(<AdminError error={galat} retry={retry} />);

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("memberi jalan keluar ke dashboard", () => {
    render(<AdminError error={galat} retry={vi.fn()} />);
    expect(
      screen.getByRole("link", { name: "Go to dashboard" }),
    ).toHaveAttribute("href", "/admin");
  });

  // Error boundary Next hanya mereset diri saat jalur BERUBAH. <Link> ke jalur
  // yang sama (galat di /admin → "Go to dashboard") tidak berbuat apa-apa;
  // <a> biasa memuat ulang penuh. jsdom tidak bisa membedakannya, jadi yang
  // dijaga sumbernya.
  it.each(["src/app/error.tsx", "src/app/admin/error.tsx"])(
    "%s: jalan keluarnya muat ulang penuh, bukan <Link>",
    (berkas) => {
      const sumber = readFileSync(join(process.cwd(), berkas), "utf8");
      expect(sumber).not.toMatch(/from "next\/link"/);
      expect(sumber).toMatch(
        /<a href="\/(admin)?" className=\{errorLinkClass\}>/,
      );
    },
  );

  it("pemilik situs bisa melihat pesan galat dan kode rujukannya", () => {
    render(<AdminError error={galat} retry={vi.fn()} />);
    expect(screen.getByText("Technical details")).toBeInTheDocument();
    expect(screen.getByText("Too many re-renders.")).toBeInTheDocument();
    expect(screen.getByText("3141592653")).toBeInTheDocument();
  });

  it("tanpa pesan maupun digest, bagian rincian tidak ditampilkan", () => {
    render(<AdminError error={null} retry={vi.fn()} />);
    expect(screen.queryByText("Technical details")).not.toBeInTheDocument();
  });
});

describe("error.tsx (root)", () => {
  it("menawarkan coba lagi dan kembali ke beranda", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    render(<RootError error={galat} retry={retry} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "This page couldn't load",
      }),
    ).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("pengunjung TIDAK diperlihatkan pesan galat — hanya kode rujukan", () => {
    render(<RootError error={galat} retry={vi.fn()} />);
    expect(screen.queryByText("Too many re-renders.")).not.toBeInTheDocument();
    expect(screen.getByText("3141592653")).toBeInTheDocument();
  });
});

describe("not-found.tsx", () => {
  it("memakai token tema, bukan warna terang yang ditulis langsung", () => {
    render(<NotFound />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute(
      "href",
      "/",
    );

    const sumber = readFileSync(
      join(process.cwd(), "src/app/not-found.tsx"),
      "utf8",
    );
    expect(sumber).not.toMatch(/bg-gray-|text-gray-|text-blue-/);
  });
});

describe("global-error.tsx", () => {
  const html = () =>
    renderToStaticMarkup(<GlobalError error={galat} retry={vi.fn()} />);

  it("merender dokumen sendiri: <html>, <body>, gaya, dan jalan keluar", () => {
    const keluaran = html();
    expect(keluaran).toMatch(/^<html lang="en">/);
    expect(keluaran).toContain("<body>");
    expect(keluaran).toContain("Try again");
    expect(keluaran).toContain('<a href="/">Back to home</a>');
    expect(keluaran).toContain("Reference: 3141592653");
    // Pesan galat tidak ditampilkan ke pengunjung.
    expect(keluaran).not.toContain("Too many re-renders.");
  });

  it("gayanya ikut dirender dan punya tema terang dan gelap", () => {
    const keluaran = html();
    const gaya = keluaran.slice(
      keluaran.indexOf("<style>"),
      keluaran.indexOf("</style>"),
    );
    expect(gaya).toContain(":root[data-theme=light]");
    expect(gaya).toContain(":root[data-theme=dark]");
    expect(gaya).toContain("color-scheme: light");
  });

  it("tidak bergantung pada komponen lain (yang bisa jadi penyebab galatnya)", () => {
    const sumber = readFileSync(
      join(process.cwd(), "src/app/global-error.tsx"),
      "utf8",
    );
    const impor = [...sumber.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    expect(impor.sort()).toEqual(["@/lib/errorInfo", "@/lib/theme", "react"]);
    // Kelas Tailwind tidak berarti apa-apa di sini: stylesheet situs tidak ikut.
    expect(sumber).not.toMatch(/className="[^"]*\b(bg|text)-/);
  });
});

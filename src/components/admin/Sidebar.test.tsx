import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/admin";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

import {
  activeNavLabel,
  isItemActive,
  Sidebar,
} from "@/components/admin/Sidebar";

describe("isItemActive", () => {
  // Dulu laci di ponsel memakai aturan sendiri (startsWith) sehingga
  // "Dashboard" menyala di semua halaman admin.
  it("akar /admin hanya aktif bila persis", () => {
    const dashboard = { href: "/admin", label: "Dashboard" };
    expect(isItemActive("/admin", dashboard)).toBe(true);
    expect(isItemActive("/admin/projects", dashboard)).toBe(false);
  });

  it("halaman lain aktif untuk dirinya dan anak-anaknya, bukan awalan serupa", () => {
    const projects = { href: "/admin/projects", label: "Projects" };
    expect(isItemActive("/admin/projects", projects)).toBe(true);
    expect(isItemActive("/admin/projects/123", projects)).toBe(true);
    expect(isItemActive("/admin/projects-lama", projects)).toBe(false);
  });

  it("grup aktif bila salah satu anaknya aktif", () => {
    const grup = {
      label: "Content",
      items: [{ href: "/admin/tags", label: "Tags" }],
    };
    expect(isItemActive("/admin/tags", grup)).toBe(true);
    expect(isItemActive("/admin", grup)).toBe(false);
  });
});

describe("activeNavLabel", () => {
  it("mengembalikan label halaman yang dibuka", () => {
    expect(activeNavLabel("/admin")).toBe("Dashboard");
    expect(activeNavLabel("/admin/contact-messages")).toBe("Messages");
    expect(activeNavLabel("/admin/tidak-ada")).toBeNull();
  });
});

describe("Sidebar", () => {
  beforeEach(() => {
    pathname = "/admin/projects";
  });

  it("menandai tepat satu halaman sebagai halaman sekarang", () => {
    render(<Sidebar role="admin" />);
    const aktif = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("aria-current") === "page");
    expect(aktif).toHaveLength(1);
    expect(aktif[0]).toHaveTextContent("Projects");
  });

  it("memuat kelima menu dan tautan kembali ke situs", () => {
    render(<Sidebar role="admin" />);
    const nav = screen.getByRole("navigation", { name: "Admin" });
    expect(nav).toHaveTextContent(
      /Dashboard.*Experience.*Projects.*Tags.*Messages/,
    );
    expect(screen.getByRole("link", { name: /View site/ })).toHaveAttribute(
      "href",
      "/",
    );
  });

  // Di ponsel sidebar berada di dalam laci: laci harus menutup saat sebuah
  // tautan diklik, kalau tidak ia menutupi halaman yang baru dibuka.
  it("memanggil onNavigate saat sebuah tautan diklik", async () => {
    const onNavigate = vi.fn();
    render(<Sidebar role="admin" onNavigate={onNavigate} />);
    // jsdom tidak bisa berpindah halaman; cegah supaya tidak ada derau galat.
    document.addEventListener("click", (e) => e.preventDefault(), {
      once: true,
    });
    await userEvent.click(screen.getByRole("link", { name: "Tags" }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});

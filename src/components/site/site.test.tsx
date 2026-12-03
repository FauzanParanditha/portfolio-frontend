import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { ExperienceSection } from "@/components/ExperienceSection";
import { ProjectCover } from "@/components/site/ProjectCover";
import { coverVariant, monogram } from "@/lib/coverStyle";
import { SiteNav } from "@/components/site/SiteNav";
import { StackAccordion } from "@/components/site/StackAccordion";
import { StackMarquee } from "@/components/site/StackMarquee";
import type { Experience } from "@/types/experience";

const pathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

// next/image butuh konfigurasi runtime Next; <img> biasa cukup untuk
// memeriksa apa yang dirender.
vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
  }: Pick<ComponentProps<"img">, "alt"> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

describe("ProjectCover", () => {
  const base = {
    title: "Payhub — Payment Aggregator",
    slug: "payhub",
    category: "API",
    tags: ["TypeScript", "Express"],
    sizes: "100vw",
  };

  it("monogram diambil dari nama produk (sebelum — atau kurung)", () => {
    expect(monogram("Payhub — Payment Aggregator")).toBe("Payhub");
    expect(monogram("PPND Portal")).toBe("PPND");
    expect(monogram(".id Registry Meeting 2026")).toBe("IRM");
    expect(monogram("PANDI SSO (OpenID Connect)")).toBe("PSSO");
    expect(monogram("Registry & Registrar Console")).toBe("RRC");
    expect(monogram("Bot")).toBe("Bot");
    expect(monogram("Supercalifragilistic")).toBe("Su");
  });

  it("monogram tiap proyek situs ini berbeda (dulu PPND Portal dan Payhub sama-sama PP)", () => {
    const titles = [
      "Developer Day Hackathon Platform",
      "PPND Portal",
      "Lomba Aksara Nusantara",
      ".id Registry Meeting 2026",
      "Payhub — Payment Aggregator",
      "Registry & Registrar Console",
      "Domain Monitoring Telegram Bot",
      "Domain Monitoring Dashboard",
      "PANDI Sekretaris AI",
      "Registrar Payment Gateway",
      "PANDI SSO (OpenID Connect)",
      "PANDI Messaging — Notification Gateway",
    ];
    const marks = titles.map(monogram);
    expect(new Set(marks).size).toBe(titles.length);
  });

  it("varian sampul tetap untuk satu slug, dan beragam antarproyek", () => {
    const slugs = [
      "developerday-hackathon",
      "ppnd-portal",
      "lomba-aksara-nusantara",
      "id-registry-meeting-2026",
      "payhub-payment-aggregator",
      "registry-registrar-console",
    ];
    const v = slugs.map((s) => coverVariant(s, 4));
    expect(coverVariant(slugs[0], 4)).toEqual(v[0]);
    expect(new Set(v.map((x) => x.layout)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(v.map((x) => x.tone)).size).toBeGreaterThanOrEqual(3);
    // Tata letak "stack" butuh minimal dua teknologi.
    for (const s of slugs) expect(coverVariant(s, 1).layout).not.toBe("stack");
  });

  it("tanpa cover: sampul digambar dari data proyek, tanpa foto stok", () => {
    const { container } = render(<ProjectCover {...base} src="" />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("Payhub")).toBeInTheDocument();
    expect(screen.getByText("API")).toBeInTheDocument();
    expect(screen.getByText("Express")).toBeInTheDocument();
  });

  it("cover berskema berbahaya diperlakukan seperti kosong", () => {
    const { container } = render(
      <ProjectCover {...base} src="javascript:alert(1)" />,
    );
    expect(container.querySelector("img")).toBeNull();
  });

  it("cover yang aman tampil di atas sampul cadangan (yang tetap ada bila gambarnya gagal)", () => {
    const { container } = render(
      <ProjectCover {...base} src="https://images.unsplash.com/x" alt="" />,
    );
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "https://images.unsplash.com/x");
    expect(img).toHaveAttribute("alt", "");
    expect(screen.getByText("Payhub")).toBeInTheDocument();
  });
});

describe("ExperienceSection", () => {
  it("tanpa entri: tidak merender apa pun (bukan judul di atas ruang kosong)", () => {
    const { container } = render(<ExperienceSection experiences={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("dengan entri: judul, perusahaan, dan periode tampil", () => {
    const exp: Experience = {
      id: "e1",
      title: "Fullstack Developer",
      company: "Contoh",
      location: "Jakarta",
      startDate: "2023",
      isCurrent: true,
      description: "Membangun API.",
      sortOrder: 1,
    };
    render(<ExperienceSection experiences={[exp]} />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Experience" }),
    ).toBeInTheDocument();
    expect(screen.getByText("at Contoh")).toBeInTheDocument();
    expect(screen.getByText("2023 — Present")).toBeInTheDocument();
  });
});

describe("StackAccordion", () => {
  const groups = [
    { type: "language", names: ["Go", "TypeScript"] },
    { type: "database", names: ["PostgreSQL"] },
  ];

  it("satu irisan terbuka pada satu waktu; tombol menyatakan keadaannya", async () => {
    const user = userEvent.setup();
    render(<StackAccordion groups={groups} />);

    const [first, second] = screen.getAllByRole("button");
    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(second).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Go")).toBeVisible();
    expect(screen.getByText("PostgreSQL")).not.toBeVisible();

    await user.click(second);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("PostgreSQL")).toBeVisible();
    expect(screen.getByText("Go")).not.toBeVisible();

    // Nomor di irisan adalah urutan (01, 02), bukan jumlah item; jumlahnya
    // ditulis di panel.
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("02")).toBeInTheDocument();
    expect(first).toHaveAccessibleName("language");
    expect(screen.getByText("1 tool")).toBeVisible();

    // Panel yang dikendalikan memang ada (aria-controls tidak menggantung).
    expect(
      document.getElementById(second.getAttribute("aria-controls")!),
    ).not.toBeNull();
  });

  it("tombol irisan yang terbuka tetap bernama (nama hanya disembunyikan visual di lg)", () => {
    render(<StackAccordion groups={groups} />);
    const [first] = screen.getAllByRole("button");
    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(first).toHaveAccessibleName("language");
    const nama = within(first).getByText("language");
    expect(nama).toHaveClass("lg:sr-only");
    expect(nama).not.toHaveClass("lg:hidden");
  });

  it("tanpa tag: bagian ini tidak dirender", () => {
    const { container } = render(<StackAccordion groups={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("StackMarquee", () => {
  it("salinan kedua (untuk putaran mulus) disembunyikan dari pembaca layar", () => {
    const { container } = render(<StackMarquee names={["Go", "Redis"]} />);
    const lists = container.querySelectorAll("ul");
    expect(lists).toHaveLength(2);
    expect(lists[0]).not.toHaveAttribute("aria-hidden");
    expect(lists[1]).toHaveAttribute("aria-hidden", "true");
    expect(within(lists[0] as HTMLElement).getByText("Go")).toBeInTheDocument();
  });

  it("tombol jeda (keyboard) menahan pita dan berganti label", async () => {
    const user = userEvent.setup();
    const { container } = render(<StackMarquee names={["Go", "Redis"]} />);
    const btn = screen.getByRole("button", { name: "Pause technology ticker" });
    await user.click(btn);
    expect(container.querySelector(".marquee")).toHaveAttribute("data-paused");
    expect(
      screen.getByRole("button", { name: "Play technology ticker" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("tanpa nama: tidak dirender", () => {
    const { container } = render(<StackMarquee names={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("SiteNav", () => {
  it("menu ponsel: tombol membuka/menutup panel, Escape menutupnya", async () => {
    const user = userEvent.setup();
    render(<SiteNav />);

    const toggle = screen.getByRole("button", { name: "Open menu" });
    const panel = document.getElementById("menu-situs")!;
    expect(toggle).toHaveAttribute("aria-controls", "menu-situs");
    expect(panel).not.toBeVisible();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(panel).toBeVisible();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("Work seragam dengan menu beranda lain: → /#work, tanpa menu Projects terpisah", () => {
    pathname.value = "/projects/payhub";
    render(<SiteNav />);
    const work = screen.getAllByRole("link", { name: "Work" });
    work.forEach((link) => expect(link).toHaveAttribute("href", "/#work"));
    expect(
      screen.queryByRole("link", { name: "Projects" }),
    ).not.toBeInTheDocument();
    // Tautan bagian beranda bukan "halaman aktif".
    work.forEach((link) => expect(link).not.toHaveAttribute("aria-current"));
    pathname.value = "/";
  });

  it("tautan ke halaman sungguhan (Playground) bertanda aktif di halamannya", () => {
    pathname.value = "/playground";
    render(<SiteNav />);
    const playground = screen.getAllByRole("link", { name: "Playground" });
    expect(
      playground.some((l) => l.getAttribute("aria-current") === "page"),
    ).toBe(true);
    pathname.value = "/";
  });
});

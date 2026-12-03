import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Project } from "@/types/portfolio";

// Halaman ini komponen server async: data diambil lewat getProjectBySlug.
// Mock agar test berjalan tanpa backend/jaringan.
const mockGetProjectBySlug = vi.fn();
vi.mock("@/lib/server/portfolio", () => ({
  getProjectBySlug: (slug: string) => mockGetProjectBySlug(slug),
}));

// notFound() asli melempar error khusus Next; cukup tiru perilaku melemparnya.
// usePathname dipakai navigasi situs (SiteNav) di kerangka halaman.
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/projects/proyek-uji",
}));

// next/image butuh konfigurasi runtime Next; di sini cukup <img> biasa supaya
// atribut `src` yang dirender bisa diperiksa langsung.
vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
  }: Pick<ComponentProps<"img">, "alt"> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

import ProjectDetailPage from "@/app/projects/[slug]/page";

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "p-1",
    slug: "proyek-uji",
    title: "Proyek Uji",
    shortDesc: "Deskripsi singkat",
    longDescription: "Deskripsi panjang",
    results: [],
    technicalDetails: {},
    isFeatured: false,
    sortOrder: 1,
    tags: [],
    features: [],
    screenshots: [],
    ...overrides,
  } as Project;
}

async function renderPage(project: Project) {
  mockGetProjectBySlug.mockResolvedValue(project);
  const ui = await ProjectDetailPage({
    params: Promise.resolve({ slug: project.slug }),
  });
  return render(ui);
}

describe("Halaman detail proyek — penyaringan URL", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("merender tombol Code & Live Demo bila URL-nya http/https", async () => {
    await renderPage(
      makeProject({
        repoUrl: "https://github.com/user/repo",
        demoUrl: "https://demo.example.com",
      }),
    );

    expect(screen.getByRole("link", { name: /code/i })).toHaveAttribute(
      "href",
      "https://github.com/user/repo",
    );
    expect(screen.getByRole("link", { name: /live demo/i })).toHaveAttribute(
      "href",
      "https://demo.example.com",
    );
  });

  it.each([
    ["javascript:", "javascript:alert(document.cookie)"],
    ["JaVaScRiPt: dengan spasi di depan", " JaVaScRiPt:alert(1)"],
    ["data:", "data:text/html,<script>alert(1)</script>"],
    ["vbscript:", "vbscript:msgbox(1)"],
  ])(
    "TIDAK merender tombol bila URL berskema %s",
    async (_label, dangerous) => {
      const { container } = await renderPage(
        makeProject({ repoUrl: dangerous, demoUrl: dangerous }),
      );

      expect(screen.queryByRole("link", { name: /code/i })).toBeNull();
      expect(screen.queryByRole("link", { name: /live demo/i })).toBeNull();
      // Pastikan tidak ada satu pun href berbahaya yang lolos ke DOM.
      const hrefs = Array.from(container.querySelectorAll("a")).map(
        (a) => a.getAttribute("href") ?? "",
      );
      // Regex, bukan `startsWith("http")`: prefiks saja meloloskan `httpx:`.
      // `mailto:` berasal dari footer situs (alamat surel dari konfigurasi) dan
      // `#isi` dari tautan lompat kerangka — keduanya bukan data proyek.
      expect(hrefs.length).toBeGreaterThan(0);
      expect(hrefs.every((h) => /^(\/|#|https?:\/\/|mailto:)/.test(h))).toBe(
        true,
      );
      expect(hrefs.some((h) => /script:|data:/i.test(h))).toBe(false);
    },
  );

  it("tidak merender cover & screenshot yang berskema berbahaya", async () => {
    const { container } = await renderPage(
      makeProject({
        coverImageUrl: "javascript:alert(1)",
        screenshots: [
          {
            imageUrl: "data:image/svg+xml,<svg onload=alert(1)>",
            sortOrder: 1,
          },
          { imageUrl: "https://images.unsplash.com/aman", sortOrder: 2 },
        ],
      }),
    );

    const srcs = Array.from(container.querySelectorAll("img")).map((img) =>
      img.getAttribute("src"),
    );
    expect(srcs).toEqual(["https://images.unsplash.com/aman"]);
    // Galeri tetap muncul untuk screenshot yang aman.
    expect(
      screen.getByRole("heading", { name: "Gallery" }),
    ).toBeInTheDocument();
  });

  // jsdom tidak menghitung tata letak, jadi yang dijaga adalah kelas yang
  // mencegah label dan nilai bertabrakan (lihat komentar di halamannya).
  it("Timeline dan Role: label dan nilai yang panjang tidak bertabrakan", async () => {
    await renderPage(
      makeProject({
        timeline: "Oct 2024 – present",
        role: "Lead Developer (backend & dashboard)",
      }),
    );

    const label = screen.getByText("Role");
    const nilai = screen.getByText("Lead Developer (backend & dashboard)");
    // Label dan nilai terikat secara semantik.
    expect(label.tagName).toBe("DT");
    expect(nilai.tagName).toBe("DD");

    const baris = label.parentElement as HTMLElement;
    expect(baris).toContainElement(nilai);
    expect(baris.className).toMatch(/\bgap-\d/); // selalu ada jarak
    expect(label).toHaveClass("shrink-0"); // label tidak terhimpit
    expect(nilai).toHaveClass("min-w-0", "text-right"); // nilai boleh turun baris

    // Kolomnya berlebar tetap di layar lebar, bukan selebar isinya.
    const kolom = baris.parentElement as HTMLElement;
    expect(kolom.tagName).toBe("DL");
    expect(kolom.className).toMatch(/\bmd:w-\d/);
    expect(kolom).toHaveClass("md:shrink-0");
  });

  it("tanpa timeline dan role, daftar kosongnya tidak dirender", async () => {
    const { container } = await renderPage(makeProject());
    expect(container.querySelector("dl")).toBeNull();
  });

  it("bilah atas: tautan aksi tidak terpotong, dan 'Back' tetap bernama lengkap", async () => {
    await renderPage(
      makeProject({
        repoUrl: "https://github.com/user/repo",
        demoUrl: "https://demo.example.com",
      }),
    );

    // Di ponsel hanya "Back" yang terlihat, tetapi nama tautannya tetap utuh.
    expect(
      screen.getByRole("link", { name: "Back to Projects" }),
    ).toHaveAttribute("href", "/projects");

    const demo = screen.getByRole("link", { name: /live demo/i });
    const aksi = demo.parentElement as HTMLElement;
    expect(aksi).toHaveClass("shrink-0", "whitespace-nowrap");
    expect(demo.querySelector("svg")).toHaveClass("shrink-0");
  });
});

describe("Halaman detail proyek — diagram alur", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("diagram 'How a payment moves' hanya di registrar-payment-gateway", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { unmount } = await renderPage(
      makeProject({ slug: "registrar-payment-gateway" }),
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "How a payment moves" }),
    ).toBeInTheDocument();
    unmount();

    await renderPage(makeProject({ slug: "payhub-payment-aggregator" }));
    expect(
      screen.queryByRole("heading", { name: "How a payment moves" }),
    ).toBeNull();
  });
});

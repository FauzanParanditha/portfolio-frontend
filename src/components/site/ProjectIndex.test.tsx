import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectIndex } from "@/components/site/ProjectIndex";
import type { Project } from "@/types/portfolio";
import { stubMotionMedia } from "@/test/media";

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
  }: Pick<ComponentProps<"img">, "alt"> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

/**
 * Guliran tiruan: kontainer heliks setinggi 900 + 5 × 450 px di layar 900 px
 * (450 px per proyek). `gulirKe(k)` menaruh puncaknya k proyek di atas layar,
 * memicu `scroll`, lalu menjalankan bingkai rAF (pewaktu palsu) sampai
 * kemajuan visual yang dihaluskan tiba.
 */
let puncak = 0;
beforeEach(() => {
  stubMotionMedia();
  vi.useFakeTimers();
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  puncak = 0;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = this.dataset.testid === "helix-container" ? puncak : 0;
      return { top, left: 0, width: 0, height: 0 } as DOMRect;
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.testid === "helix-container" ? 900 + 5 * 450 : 0;
    },
  );
});
function gulirKe(k: number) {
  puncak = -k * 450;
  act(() => {
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(3000);
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function proyek(i: number, extra: Partial<Project> = {}): Project {
  return {
    id: `id-${i}`,
    title: `Project ${i}`,
    slug: `project-${i}`,
    shortDesc: `Short description ${i}`,
    longDescription: "",
    category: "Web App",
    timeline: "2025",
    role: "Lead Developer",
    results: [],
    technicalDetails: {
      backend: "",
      database: "",
      frontend: "",
      deployment: "",
      architecture: "",
    },
    isFeatured: true,
    sortOrder: i,
    tags: [{ id: "t", name: "Go", type: "language" }],
    features: [],
    screenshots: [],
    ...extra,
  };
}

const enam = Array.from({ length: 6 }, (_, i) => proyek(i + 1));

/** Tampilan menempel = nav berlabel; tampilan daftar = daftar kartu. */
const sticky = () => screen.getByRole("navigation", { name: /projects$/ });

describe("ProjectIndex", () => {
  it("daftar nama berurutan, berupa tautan ke halaman detail", () => {
    render(<ProjectIndex projects={enam} label="Selected work" />);
    const links = within(sticky()).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(enam.map((p) => p.title));
    expect(links[2]).toHaveAttribute("href", "/projects/project-3");
  });

  it("penghitung, keadaan aktif, dan meta mengikuti posisi gulir (dengan jeda)", () => {
    const { container } = render(
      <ProjectIndex projects={enam} label="Selected work" />,
    );
    const counter = screen.getByTestId("index-counter");
    expect(counter).toHaveAttribute("data-value", "01-06");
    expect(within(sticky()).getAllByRole("link")[0]).toHaveAttribute(
      "aria-current",
      "true",
    );

    gulirKe(2);
    expect(counter).toHaveAttribute("data-value", "03-06");
    const links = within(sticky()).getAllByRole("link");
    expect(links[2]).toHaveAttribute("aria-current", "true");
    expect(links[0]).not.toHaveAttribute("aria-current");

    // Jeda: sedikit melewati proyek 3 (10% segmen), kemajuan tetap di 3.
    gulirKe(2.1);
    expect(counter).toHaveAttribute("data-value", "03-06");

    // Hanya meta proyek aktif yang dirender: satu "View case".
    const cases = screen.getAllByRole("link", { name: /View case/ });
    expect(cases).toHaveLength(1);
    expect(cases[0]).toHaveAccessibleName("View case: Project 3");

    // Heliks: kartu depan tanpa rotasi; tanpa filter blur per bingkai.
    const kartu = (i: number) =>
      container.querySelector<HTMLElement>(`[data-card="${i}"]`)!;
    expect(kartu(2).style.transform).toContain("rotateY(0.00deg)");
    expect(kartu(2).style.filter).toBe("");
    expect(kartu(3).style.filter).toBe("");
    expect(kartu(3).style.transform).toContain("rotateY(30.00deg)");
    expect(kartu(1).style.transform).toContain("rotateY(-30.00deg)");
  });

  it("kartu yang jauh dari depan tidak digambar", () => {
    const banyak = Array.from({ length: 10 }, (_, i) => proyek(i + 1));
    const { container } = render(
      <ProjectIndex projects={banyak} label="Work" />,
    );
    gulirKe(0);
    const k = (i: number) =>
      container.querySelector<HTMLElement>(`[data-card="${i}"]`)!;
    expect(k(3).style.visibility).toBe("visible");
    expect(k(5).style.visibility).toBe("hidden");
  });

  it("fokus keyboard pada nama menggulir ke posisi proyek itu di indeks", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    render(<ProjectIndex projects={enam} label="Selected work" />);
    const link = within(sticky()).getAllByRole("link")[4];
    // jsdom tidak mengenal :focus-visible.
    vi.spyOn(link, "matches").mockReturnValue(true);
    fireEvent.focus(link);
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: "instant" }),
    );
  });

  it("CTA ke semua proyek tampil bila diberikan", () => {
    render(
      <ProjectIndex
        projects={enam}
        label="Selected work"
        cta={{ href: "/projects", label: "All 12 projects" }}
      />,
    );
    for (const a of screen.getAllByRole("link", { name: /All 12 projects/ })) {
      expect(a).toHaveAttribute("href", "/projects");
    }
  });

  it("fallback: daftar kartu biasa untuk ponsel dan gerak dikurangi, dipilih dengan CSS", () => {
    const { container } = render(
      <ProjectIndex projects={enam} label="Selected work" />,
    );
    const [stickyWrap, listWrap] = container.querySelectorAll("section > div");
    expect(stickyWrap).toHaveClass("hidden", "lg:motion-safe:block");
    expect(listWrap).toHaveClass("lg:motion-safe:hidden");
    const cards = within(listWrap as HTMLElement).getAllByRole("heading", {
      level: 3,
    });
    expect(cards.map((h) => h.textContent)).toEqual(enam.map((p) => p.title));
    // Bukan menempel: tidak ada penanda guliran di daftar.
    expect(listWrap.querySelector("[data-step]")).toBeNull();
  });

  it("hasil hanya tampil bila ada di data proyek — tidak ada angka karangan", () => {
    const dengan = [
      proyek(1, { results: ["Cut checkout time to 2s"] }),
      proyek(2),
    ];
    render(<ProjectIndex projects={dengan} label="Work" />);
    expect(
      screen.getAllByText("Cut checkout time to 2s").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("hasil lain dengan jumlah sama: kartu digambar ulang untuk daftar baru", () => {
    const { container, rerender } = render(
      <ProjectIndex projects={enam} label="Work" />,
    );
    gulirKe(0);
    const kartu = () => container.querySelectorAll<HTMLElement>("[data-card]");
    // Kartu 4 (jauh) tersembunyi pada daftar pertama.
    expect(kartu()[4].style.visibility).toBe("hidden");
    const lain = Array.from({ length: 6 }, (_, i) =>
      proyek(i + 11, { slug: `lain-${i}` }),
    );
    rerender(<ProjectIndex projects={lain} label="Work" />);
    // Elemen baru (key berbeda) ikut diberi pose — tidak tertinggal tanpa
    // transform karena efeknya hanya bergantung pada jumlah.
    expect(kartu()[0].style.transform).toContain("rotateY(0.00deg)");
    expect(kartu()[1].style.transform).toContain("rotateY(30.00deg)");
    expect(kartu()[4].style.visibility).toBe("hidden");
  });

  it("tautan daftar heliks bertarget sentuh 44 px; 'View case' stabil saat ganti proyek", () => {
    render(<ProjectIndex projects={enam} label="Work" />);
    const link = within(sticky()).getAllByRole("link")[0];
    expect(link).toHaveClass("min-h-11");
    const view = screen.getByRole("link", { name: "View case: Project 1" });
    gulirKe(2);
    expect(screen.getByRole("link", { name: "View case: Project 3" })).toBe(
      view,
    );
  });

  it("tanpa proyek: tidak merender apa pun", () => {
    const { container } = render(<ProjectIndex projects={[]} label="Work" />);
    expect(container).toBeEmptyDOMElement();
  });
});

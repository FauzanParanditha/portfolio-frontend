import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WorkCarousel } from "@/components/site/WorkCarousel";
import type { Project } from "@/types/portfolio";

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
  }: Pick<ComponentProps<"img">, "alt"> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
// WebGL tidak ada di jsdom: komponen dinamis tidak dirender sama sekali, jadi
// yang diuji adalah jalur pita DOM (sama dengan fallback tanpa WebGL).
vi.mock("next/dynamic", () => ({ default: () => () => null }));

const proyek = (i: number): Project => ({
  id: `id-${i}`,
  title: `Project ${i}`,
  slug: `project-${i}`,
  shortDesc: `Short ${i}`,
  longDescription: "",
  category: "Web App",
  timeline: `202${i}`,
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
});
const enam = [1, 2, 3, 4, 5, 6].map(proyek);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  push.mockReset();
});

const jalan = () => act(() => void vi.advanceTimersByTime(2000));
const panggung = () => screen.getByRole("group", { name: /arrow keys/ });
const stage = () => panggung().closest("div.hidden") as HTMLElement;

describe("WorkCarousel (beranda)", () => {
  it("daftar proyek berurutan sebagai tautan, plus tautan ke semua proyek", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const nav = within(stage()).getByRole("navigation", { name: /projects$/ });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(
      enam.map((p, i) => `0${i + 1}${p.title}`),
    );
    expect(links[1]).toHaveAttribute("href", "/projects/project-2");
    expect(
      within(stage()).getByRole("link", { name: /All 12 projects/ }),
    ).toHaveAttribute("href", "/projects");
  });

  it("Next/Prev memperbarui proyek aktif, penghitung, judul, dan aria-live", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const s = stage();
    const counter = within(s).getByTestId("carousel-counter");
    expect(counter).toHaveAttribute("data-value", "01-06");

    fireEvent.click(within(s).getByRole("button", { name: "Next project" }));
    jalan();
    expect(counter).toHaveAttribute("data-value", "02-06");
    expect(within(s).getByText("Project 2 of 6: Project 2")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    expect(within(s).getByTestId("carousel-title").textContent).toContain(
      "Project 2",
    );
    expect(
      within(s).getByRole("link", { name: "View case: Project 2" }),
    ).toHaveAttribute("href", "/projects/project-2");

    fireEvent.click(
      within(s).getByRole("button", { name: "Previous project" }),
    );
    fireEvent.click(
      within(s).getByRole("button", { name: "Previous project" }),
    );
    jalan();
    // Melingkar: sebelum yang pertama adalah yang terakhir.
    expect(counter).toHaveAttribute("data-value", "06-06");
  });

  it("panah kiri/kanan saat panggung difokus; Enter membuka proyek aktif", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const g = panggung();
    fireEvent.keyDown(g, { key: "ArrowRight" });
    fireEvent.keyDown(g, { key: "ArrowRight" });
    jalan();
    expect(within(stage()).getByTestId("carousel-counter")).toHaveAttribute(
      "data-value",
      "03-06",
    );
    fireEvent.keyDown(g, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/projects/project-3");
  });

  it("hanya data nyata di kanan bawah: timeline dan peran, tanpa angka karangan", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const s = stage();
    expect(within(s).getByText("Timeline")).toBeInTheDocument();
    expect(within(s).getByText("2021")).toBeInTheDocument();
    expect(within(s).getByText("Role")).toBeInTheDocument();
    expect(s.textContent).not.toMatch(/%|\+\d|\d\+/);
  });

  it("fallback (ponsel, gerak dikurangi): deret scroll-snap dipilih dengan CSS", () => {
    const { container } = render(<WorkCarousel projects={enam} total={12} />);
    const [glWrap, listWrap] = container.querySelectorAll("section > div");
    expect(glWrap).toHaveClass("hidden", "lg:motion-safe:block");
    expect(listWrap).toHaveClass("lg:motion-safe:hidden");
    const list = within(listWrap as HTMLElement).getByRole("list");
    expect(list).toHaveClass("snap-x", "overflow-x-auto");
    expect(
      within(list)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(enam.map((p) => p.title));
  });

  it("tanpa WebGL: pita DOM berisi sampul tetap tampil", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    expect(panggung()).toHaveAttribute("data-gl", "off");
    expect(
      panggung().querySelectorAll(
        ":scope > [aria-hidden] > .rounded-\\[1\\.5rem\\]",
      ).length,
    ).toBe(6);
  });

  it("tanpa proyek: tidak dirender", () => {
    const { container } = render(<WorkCarousel projects={[]} total={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});

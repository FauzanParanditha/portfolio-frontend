import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectIndex } from "@/components/site/ProjectIndex";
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

/** IntersectionObserver tiruan: test memicu penanda mana yang dilintasi. */
let lintasi: (step: number) => void = () => {};
beforeEach(() => {
  class IO {
    private els: Element[] = [];
    constructor(private cb: IntersectionObserverCallback) {
      lintasi = (step) =>
        this.cb(
          this.els
            .filter((el) => (el as HTMLElement).dataset.step === String(step))
            .map(
              (target) =>
                ({ target, isIntersecting: true }) as IntersectionObserverEntry,
            ),
          this as unknown as IntersectionObserver,
        );
    }
    observe(el: Element) {
      this.els.push(el);
    }
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", IO);
});
afterEach(() => vi.unstubAllGlobals());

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

  it("penghitung, keadaan aktif, penanda, dan meta mengikuti penanda guliran", () => {
    render(<ProjectIndex projects={enam} label="Selected work" />);
    const counter = screen.getByTestId("index-counter");
    expect(counter).toHaveAttribute("data-value", "01-06");
    expect(within(sticky()).getAllByRole("link")[0]).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByTestId("index-marker")).toBeInTheDocument();

    act(() => lintasi(2));
    expect(counter).toHaveAttribute("data-value", "03-06");
    const links = within(sticky()).getAllByRole("link");
    expect(links[2]).toHaveAttribute("aria-current", "true");
    expect(links[0]).not.toHaveAttribute("aria-current");
    // Hanya meta proyek aktif yang dirender: satu "View case".
    const cases = screen.getAllByRole("link", { name: /View case/ });
    expect(cases).toHaveLength(1);
    expect(cases[0]).toHaveAccessibleName("View case: Project 3");
    // Dek: tepat satu kartu di depan, sisanya kartu hantu.
    expect(document.querySelectorAll('[data-deck="front"]')).toHaveLength(1);
    expect(document.querySelector('[data-deck="-1"]')).not.toBeNull();
    expect(document.querySelector('[data-deck="1"]')).not.toBeNull();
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

  it("tanpa proyek: tidak merender apa pun", () => {
    const { container } = render(<ProjectIndex projects={[]} label="Work" />);
    expect(container).toBeEmptyDOMElement();
  });
});

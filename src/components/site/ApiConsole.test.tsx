import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiConsole, type ConsoleProject } from "./ApiConsole";

const proyek: ConsoleProject[] = [
  {
    slug: "payhub-payment-aggregator",
    title: "Payhub — Payment Aggregator",
    category: "API",
    timeline: "Oct 2024 – present",
    tags: ["TypeScript", "Express"],
  },
  { slug: "ppnd-portal", title: "PPND Portal", category: "Web App", tags: [] },
  { slug: "lomba", title: "Lomba Aksara Nusantara", tags: ["Go"] },
];

/** Tiruan matchMedia: `reduce` menentukan preferensi gerak. */
function gerak(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const baris = () => screen.getAllByRole("listitem");
const aktif = () => baris().findIndex((li) => li.getAttribute("aria-current"));
/** Garis kemajuan baris aktif = pewaktu putaran; akhir animasinya memajukan sorotan. */
const habiskanPutaran = () =>
  fireEvent.animationEnd(screen.getByTestId("console-progress"));

afterEach(() => vi.unstubAllGlobals());

describe("ApiConsole", () => {
  it("menampilkan permintaan, status, dan semua proyek unggulan tanpa tautan", () => {
    gerak(false);
    render(<ApiConsole projects={proyek} />);
    expect(screen.getByText("/api/v1/projects?featured=true")).toBeVisible();
    expect(screen.getByText(/200 · 3 items/)).toBeInTheDocument();
    expect(baris()).toHaveLength(3);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(aktif()).toBe(0);
  });

  it("berpindah tiap putaran dan kembali ke awal setelah yang terakhir", () => {
    gerak(false);
    render(<ApiConsole projects={proyek} />);
    habiskanPutaran();
    expect(aktif()).toBe(1);
    habiskanPutaran();
    habiskanPutaran();
    expect(aktif()).toBe(0);
  });

  it("tombol jeda menghentikan putaran dan berganti menjadi tombol putar", () => {
    gerak(false);
    render(<ApiConsole projects={proyek} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Pause project preview" }),
    );
    // Tanpa garis kemajuan tidak ada yang bisa memajukan sorotan.
    expect(screen.queryByTestId("console-progress")).toBeNull();
    expect(aktif()).toBe(0);

    fireEvent.click(
      screen.getByRole("button", { name: "Play project preview" }),
    );
    habiskanPutaran();
    expect(aktif()).toBe(1);
  });

  it("gerak dikurangi: diam sejak awal, tetapi tombol putar tetap berfungsi", () => {
    gerak(true);
    render(<ApiConsole projects={proyek} />);
    expect(screen.queryByTestId("console-progress")).toBeNull();
    const tombol = screen.getByRole("button", { name: "Play project preview" });
    // Bidang sentuh 44 px (size-11).
    expect(tombol).toHaveClass("size-11");

    fireEvent.click(tombol);
    habiskanPutaran();
    expect(aktif()).toBe(1);
  });

  it("kursor yang singgah di baris menampilkan proyek itu dan menahan putaran", () => {
    gerak(false);
    render(<ApiConsole projects={proyek} />);
    fireEvent.pointerEnter(baris()[2], { pointerType: "mouse" });
    expect(aktif()).toBe(2);
    expect(
      screen.getByTestId("console-progress").style.animationPlayState,
    ).toBe("paused");
    fireEvent.pointerLeave(screen.getByRole("list"));
    expect(
      screen.getByTestId("console-progress").style.animationPlayState,
    ).toBe("running");
  });

  it("JSON proyek ditulis dari datanya, tag sebaris", () => {
    gerak(false);
    const { container } = render(<ApiConsole projects={proyek} />);
    const json = container.querySelectorAll("pre")[0].textContent;
    expect(json).toContain('"slug": "payhub-payment-aggregator",');
    expect(json).toContain('"timeline": "Oct 2024 – present",');
    expect(json).toContain('"tags": ["TypeScript", "Express"]');
    // Field kosong tidak ditulis sebagai string kosong.
    expect(json).not.toContain('"role"');
  });

  it("satu proyek: tidak ada putaran, tidak ada tombol", () => {
    gerak(false);
    render(<ApiConsole projects={proyek.slice(0, 1)} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByTestId("console-progress")).toBeNull();
  });

  it("tanpa data: keadaan kosong dengan jalan ke /projects", () => {
    gerak(false);
    render(<ApiConsole projects={[]} />);
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "See all projects" }),
    ).toHaveAttribute("href", "/projects");
  });
});

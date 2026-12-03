import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectFinder } from "@/components/site/ProjectFinder";
import type { FinderProject } from "@/lib/finder";

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
  }: Pick<ComponentProps<"img">, "alt"> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

const P: FinderProject[] = [
  {
    slug: "a",
    title: "Alpha",
    category: "Web App",
    role: "Lead",
    tags: ["Go", "Next.js"],
  },
  { slug: "b", title: "Beta", category: "API", tags: ["TypeScript"] },
  { slug: "c", title: "Gamma", category: "Website", tags: ["Next.js"] },
  { slug: "d", title: "Delta", category: "Web App", tags: ["Python"] },
];

const fetchMock = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const hasil = () => screen.queryByRole("list", { name: "Matching projects" });
const judul = () =>
  within(hasil()!)
    .getAllByRole("link")
    .map((a) => a.textContent);

describe("ProjectFinder", () => {
  it("muat awal: kalimat, 3 kartu pertama, tanpa fetch", () => {
    render(<ProjectFinder projects={P} apiBase="http://api.test/api/v1" />);
    expect(screen.getByRole("combobox", { name: "Project type" })).toHaveValue(
      "",
    );
    expect(screen.getByRole("combobox", { name: "Technology" })).toHaveValue(
      "",
    );
    expect(judul()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(within(hasil()!).getAllByRole("link")[0]).toHaveAttribute(
      "href",
      "/projects/a",
    );
    expect(
      screen.getByText(/^4 projects: Alpha, Beta, Gamma, and more\.$/),
    ).toHaveAttribute("aria-live", "polite");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("memilih jenis + teknologi menyaring kartu dan tautan View all memakai tag", () => {
    render(<ProjectFinder projects={P} apiBase="http://api.test/api/v1" />);
    fireEvent.change(screen.getByRole("combobox", { name: "Project type" }), {
      target: { value: "Web App" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Technology" }), {
      target: { value: "Go" },
    });
    expect(judul()).toEqual(["Alpha"]);
    expect(screen.getByRole("link", { name: /View all/ })).toHaveAttribute(
      "href",
      "/projects?tag=Go",
    );
    expect(screen.getByText("1 project: Alpha.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tanpa hasil: keadaan kosong ramah dengan saran yang berhasil", () => {
    render(<ProjectFinder projects={P} apiBase="http://api.test/api/v1" />);
    fireEvent.change(screen.getByRole("combobox", { name: "Project type" }), {
      target: { value: "Website" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Technology" }), {
      target: { value: "Go" },
    });
    expect(
      screen.getAllByText("No Go-powered websites yet.").length,
    ).toBeGreaterThan(0);
    fireEvent.click(
      screen.getByRole("button", { name: "Go-powered projects" }),
    );
    expect(judul()).toEqual(["Alpha"]);
  });

  it("Surprise me memilih kombinasi yang punya hasil", () => {
    render(<ProjectFinder projects={P} apiBase="http://api.test/api/v1" />);
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole("button", { name: /Surprise me/ }));
      expect(hasil()).not.toBeNull();
    }
  });

  it("panel developer: tertutup bawaan; dibuka → fetch API asli tanpa kredensial", async () => {
    fetchMock.mockResolvedValue({
      status: 200,
      text: async () => JSON.stringify({ data: [{ slug: "a" }] }),
    });
    render(<ProjectFinder projects={P} apiBase="http://api.test/api/v1" />);
    const btn = screen.getByRole("button", { name: /see the API response/ });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    fireEvent.change(screen.getByRole("combobox", { name: "Technology" }), {
      target: { value: "Go" },
    });
    fireEvent.click(btn);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/projects?tag=Go&limit=50");
    expect(init).toMatchObject({ credentials: "omit" });
    const panel = screen.getByRole("region", { name: "API response" });
    expect(within(panel).getByText(/200 ·/)).toBeInTheDocument();
    expect(within(panel).getByText('"slug"')).toBeInTheDocument();
  });

  it("daftar kosong (API mati saat render): pesan wajar, tanpa 'Surprise me'", () => {
    render(<ProjectFinder projects={[]} apiBase="http://api.test/api/v1" />);
    expect(
      screen.getAllByText("Projects could not be loaded just now.").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/No all projects yet/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Surprise me/ })).toBeNull();
    expect(
      screen.getByRole("link", { name: /See all projects/ }),
    ).toHaveAttribute("href", "/projects");
  });

  it("panel developer tanpa alamat API: pesan, bukan 'Loading…' selamanya", async () => {
    render(<ProjectFinder projects={P} apiBase="" />);
    fireEvent.click(
      screen.getByRole("button", { name: /see the API response/ }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      screen.getByText(/API address is not configured/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).toBeNull();
  });

  it("respons yang datang setelah dibatalkan tidak ditampilkan", async () => {
    let selesai: (r: unknown) => void = () => {};
    fetchMock.mockImplementation(
      () => new Promise((resolve) => (selesai = resolve)),
    );
    const { unmount } = render(
      <ProjectFinder projects={P} apiBase="http://api.test/api/v1" />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /see the API response/ }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    // Pilihan berganti → permintaan lama dibatalkan.
    fireEvent.change(screen.getByRole("combobox", { name: "Technology" }), {
      target: { value: "Go" },
    });
    await act(async () => {
      selesai({
        status: 200,
        text: async () => JSON.stringify({ data: "lama" }),
      });
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.queryByText('"lama"')).toBeNull();
    unmount();
  });
});

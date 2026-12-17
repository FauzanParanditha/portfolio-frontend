import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

/**
 * Beranda dirender sungguhan (komponen server async, data ditiru):
 * bento "Built to stay readable." sudah dicabut, diagram alur tinggal di
 * halaman detail proyeknya, dan statistik "76% handler tests" tidak tampil.
 */
vi.mock("@/lib/server/portfolio", () => ({
  getFeaturedProjects: async () => [],
  getProjectIndex: async () => ({ total: 0, usedTags: [], finder: [] }),
  getExperiences: async () => [],
  getTags: async () => [{ id: "t", name: "Go", type: "language" }],
}));
// Status asisten dibaca dari paranditha.ai.id; test tidak boleh menyentuh jaringan.
vi.mock("@/lib/server/assistant", () => ({
  getAssistantStatus: async () => null,
}));
// Kartu asisten membaca preferensi gerak; jsdom tidak punya matchMedia.
vi.stubGlobal("matchMedia", (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: () => {} }),
}));
vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
  }: Pick<ComponentProps<"img">, "alt"> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));
vi.mock("next/dynamic", () => ({ default: () => () => null }));

import Home from "@/app/page";

describe("beranda", () => {
  it("tanpa bento, tanpa diagram alur, tanpa statistik 76%", async () => {
    render(await Home());
    expect(
      screen.getByRole("region", { name: "How I build" }),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Built to stay readable/);
    expect(document.body.textContent).not.toMatch(/76%|Handler tests/);
    expect(
      screen.queryByRole("heading", { name: "How a payment moves" }),
    ).toBeNull();
  });
});

import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { WorkShowcase } from "@/components/site/WorkShowcase";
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

const proyek = (i: number): Project => ({
  id: `id-${i}`,
  title: `Project ${i}`,
  slug: `project-${i}`,
  shortDesc: `Short ${i}`,
  longDescription: "",
  category: "Web App",
  timeline: "2025",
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

describe("WorkShowcase (beranda)", () => {
  it("judul menempel, tautan ke semua proyek, dan satu kartu per proyek unggulan", () => {
    const projects = [1, 2, 3].map(proyek);
    const { container } = render(
      <WorkShowcase projects={projects} total={12} />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Selected work" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /All 12 projects/ }),
    ).toHaveAttribute("href", "/projects");
    // Kolom judul menempel di layar lebar.
    expect(container.querySelector(".lg\\:sticky")).not.toBeNull();
    const cards = within(container.querySelector("ol")!).getAllByRole(
      "heading",
      {
        level: 3,
      },
    );
    expect(cards.map((h) => h.textContent)).toEqual(
      projects.map((p) => p.title),
    );
    expect(screen.getByRole("link", { name: "Project 2" })).toHaveAttribute(
      "href",
      "/projects/project-2",
    );
  });

  it("tanpa proyek unggulan: tidak dirender", () => {
    const { container } = render(<WorkShowcase projects={[]} total={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});

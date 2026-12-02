import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ProcessSteps } from "@/components/site/ProcessSteps";
import {
  BACKEND_REPO_URL,
  PROCESS_INTRO,
  PROCESS_META,
  PROCESS_STEPS,
} from "@/content/process";

describe("ProcessSteps", () => {
  it("empat langkah: Model → Contract → Build & test → Ship, masing-masing bersumber", () => {
    expect(PROCESS_STEPS.map((s) => s.label)).toEqual([
      "Model",
      "Contract",
      "Build & test",
      "Ship",
    ]);
    for (const step of PROCESS_STEPS) {
      expect(step.deliverables.length).toBeGreaterThan(0);
      expect(step.sources.length).toBeGreaterThan(0);
    }
  });

  it("empat blok berurutan dengan judul, isi, dan deliverable", () => {
    render(<ProcessSteps />);
    const titles = screen.getAllByRole("heading", { level: 3 });
    expect(titles.map((h) => h.textContent)).toEqual(
      PROCESS_STEPS.map((s) => s.title),
    );
    const lists = screen.getAllByRole("list", { name: "Deliverables" });
    expect(lists).toHaveLength(4);
    expect(
      within(lists[3]).getByText("Rollback in one command"),
    ).toBeInTheDocument();
  });

  it("bahasa manfaat: paragraf dan pembuka tanpa istilah teknis; sumber tetap dicatat", () => {
    const istilah =
      /\b(atlas|distroless|GHCR|RequireRole|AuthJWT|govulncheck|AutoMigrate|requestId|Swagger|gofmt|SHA)\b|update\.sh|\{ ?data ?\}/;
    expect(PROCESS_STEPS.map((s) => s.title)).toEqual([
      "Get the data right first",
      "Agree before building",
      "Every door locked and tested",
      "Ship safely, undo anytime",
    ]);
    for (const step of PROCESS_STEPS) {
      expect(step.body).not.toMatch(istilah);
      // 1–2 kalimat.
      expect(
        step.body.split(/[.!?](\s|$)/).filter((x) => x.trim().length > 2)
          .length,
      ).toBeLessThanOrEqual(2);
      expect(step.sources.length).toBeGreaterThan(0);
    }
    expect(PROCESS_INTRO).not.toMatch(istilah);
    render(<ProcessSteps />);
    expect(screen.getByText(PROCESS_META.join(" · "))).toBeInTheDocument();
  });

  it("lapisan parallax ada di tiap blok: cahaya, nomor bergaris luar, kartu, chip", () => {
    const { container } = render(<ProcessSteps />);
    const blocks = container.querySelectorAll(".process-step");
    expect(blocks).toHaveLength(4);
    blocks.forEach((block, i) => {
      expect(block.querySelector(".px-glow")).not.toBeNull();
      expect(block.querySelector(".px-num")?.textContent).toBe(`0${i + 1}`);
      expect(block.querySelector(".px-card")).not.toBeNull();
      expect(block.querySelectorAll(".px-chip").length).toBe(
        PROCESS_STEPS[i].deliverables.length,
      );
    });
  });

  it("parallax hanya bila didukung dan gerak tidak dikurangi; selain itu diam", () => {
    const css = readFileSync(
      join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    // Satu-satunya tempat timeline dan lapisan parallax dipasang: di dalam
    // @supports (animation-timeline) + prefers-reduced-motion: no-preference.
    const mulai = css.indexOf(
      "@supports (animation-timeline: view()) {\n  @media (prefers-reduced-motion: no-preference) {\n    .process-step {",
    );
    expect(mulai).toBeGreaterThan(0);
    for (const kelas of [".px {", ".px-glow {", ".px-num {", ".px-chip {"]) {
      expect(css.indexOf(kelas)).toBeGreaterThan(mulai);
    }
    expect(css.match(/view-timeline: --step/g)).toHaveLength(1);
  });

  it("menautkan repo backend publik", () => {
    render(<ProcessSteps />);
    const a = screen.getByRole("link", { name: /backend on GitHub/ });
    expect(a).toHaveAttribute("href", BACKEND_REPO_URL);
    expect(a).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });
});

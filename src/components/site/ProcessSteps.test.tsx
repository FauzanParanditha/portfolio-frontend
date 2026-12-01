import { act, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProcessSteps } from "@/components/site/ProcessSteps";
import { BACKEND_REPO_URL, PROCESS_STEPS } from "@/content/process";

/** IntersectionObserver tiruan: test memilih blok yang melintasi tengah layar. */
let lintasi: (step: number) => void = () => {};
beforeEach(() => {
  class IO {
    private els: Element[] = [];
    constructor(private cb: IntersectionObserverCallback) {
      lintasi = (step) =>
        this.cb(
          this.els
            .filter(
              (el) => el.getAttribute("data-process-step") === String(step),
            )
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
      within(lists[3]).getByText("update.sh --rollback"),
    ).toBeInTheDocument();
  });

  it("bilah kemajuan: langkah aktif mengikuti blok di tengah layar", () => {
    render(<ProcessSteps />);
    const nav = screen.getByRole("navigation", { name: "Process steps" });
    const links = within(nav).getAllByRole("link");
    expect(links).toHaveLength(4);
    expect(links[0]).toHaveAttribute("aria-current", "step");
    expect(links[2]).toHaveAttribute("href", "#process-step-2");

    act(() => lintasi(2));
    expect(links[2]).toHaveAttribute("aria-current", "step");
    expect(screen.getByTestId("process-counter").textContent).toMatch(
      /03 — 04/,
    );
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

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProcessSteps } from "@/components/site/ProcessSteps";
import { BACKEND_REPO_URL, PROCESS_STEPS } from "@/content/process";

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

describe("ProcessSteps", () => {
  it("empat langkah: Model → Contract → Build & test → Ship", () => {
    expect(PROCESS_STEPS.map((s) => s.label)).toEqual([
      "Model",
      "Contract",
      "Build & test",
      "Ship",
    ]);
    for (const step of PROCESS_STEPS) {
      expect(step.deliverables.length).toBeGreaterThan(0);
      // Setiap langkah mencatat sumber faktanya di repo backend.
      expect(step.sources.length).toBeGreaterThan(0);
    }
  });

  it("panel menempel: penghitung, tombol langkah, dan daftar lengkap untuk pembaca layar", () => {
    const { container } = render(<ProcessSteps />);
    const nav = screen.getByRole("navigation", { name: "Process steps" });
    const buttons = within(nav).getAllByRole("button");
    expect(buttons).toHaveLength(4);
    expect(buttons[0]).toHaveAttribute("aria-current", "step");

    const counter = () =>
      container
        .querySelector("p.tabular-nums")!
        .textContent?.replace(/\s/g, "");
    expect(counter()).toBe("14");
    act(() => lintasi(2));
    expect(counter()).toBe("34");
    expect(buttons[2]).toHaveAttribute("aria-current", "step");

    // sr-only: keempat langkah lengkap, berurutan.
    const srList = container.querySelector("ol.sr-only")!;
    const headings = within(srList as HTMLElement).getAllByRole("heading");
    expect(headings.map((h) => h.textContent)).toEqual(
      PROCESS_STEPS.map((s, i) => `Step ${i + 1} of 4, ${s.label}: ${s.title}`),
    );
  });

  it("tombol langkah menggulir ke langkah itu", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    render(<ProcessSteps />);
    fireEvent.click(screen.getByRole("button", { name: /Ship/ }));
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: "instant" }),
    );
  });

  it("gerak dikurangi dan layar kecil: empat blok bertumpuk biasa, dipilih dengan CSS", () => {
    const { container } = render(<ProcessSteps />);
    const [stickyWrap, listWrap] = container.querySelectorAll("section > div");
    expect(stickyWrap).toHaveClass("hidden", "lg:motion-safe:block");
    expect(listWrap).toHaveClass("lg:motion-safe:hidden");
    const blocks = within(listWrap as HTMLElement).getAllByRole("heading", {
      level: 3,
    });
    expect(blocks.map((h) => h.textContent)).toEqual(
      PROCESS_STEPS.map((s) => s.title),
    );
    expect(listWrap.querySelector("[data-step]")).toBeNull();
  });

  it("menautkan repo backend publik", () => {
    render(<ProcessSteps />);
    for (const a of screen.getAllByRole("link", {
      name: /backend on GitHub/,
    })) {
      expect(a).toHaveAttribute("href", BACKEND_REPO_URL);
      expect(a).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
  });
});

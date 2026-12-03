import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProcessSteps } from "@/components/site/ProcessSteps";
import {
  BACKEND_REPO_URL,
  PROCESS_INTRO,
  PROCESS_META,
  PROCESS_STEPS,
} from "@/content/process";
import { stubMotionMedia } from "@/test/media";

/**
 * Halaman tiruan: kontainer panel menempel di puncak dokumen, layar 900 px.
 * `gulir(u)` menaruh kontainer `u` layar di atas layar, memicu `scroll`, dan
 * menjalankan bingkai rAF sampai gerak visual yang dihaluskan tiba.
 */
let puncak = 0;
beforeEach(() => {
  stubMotionMedia();
  vi.useFakeTimers();
  puncak = 0;
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = this.dataset.testid === "process-container" ? puncak : 0;
      return {
        top,
        bottom: top + 4950,
        left: 0,
        width: 0,
        height: 0,
      } as DOMRect;
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function gulir(u: number) {
  puncak = -u * 900;
  act(() => {
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(3000);
  });
}
const panel = () =>
  document.querySelector<HTMLElement>("[data-testid=process-container]")!;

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

  it("kedua tampilan memuat keempat langkah berurutan (panel menempel juga, untuk pembaca layar)", () => {
    const { container } = render(<ProcessSteps />);
    const [stage, list] = container.querySelectorAll("section > div");
    for (const wrap of [stage, list] as HTMLElement[]) {
      const titles = within(wrap).getAllByRole("heading", { level: 3 });
      expect(titles.map((h) => h.textContent)).toEqual(
        PROCESS_STEPS.map((s) => s.title),
      );
    }
    // Pilihan tampilan dengan CSS saja: panel di lg+ dengan gerak penuh.
    expect(stage).toHaveClass("hidden", "lg:motion-safe:block");
    expect(list).toHaveClass("lg:motion-safe:hidden");
    expect(list.querySelector("[data-testid=process-container]")).toBeNull();
    const lists = within(list as HTMLElement).getAllByRole("list", {
      name: "Deliverables",
    });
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
      "Ship safely, roll back fast",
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
    expect(
      screen.getAllByText(PROCESS_META.join(" · ")).length,
    ).toBeGreaterThan(0);
  });

  it("panel menempel: gulir → judul mengecil, penghitung, langkah aktif, jeda, kartu", () => {
    render(<ProcessSteps />);
    const counter = screen.getByTestId("process-counter");
    const title = document.getElementById("process-title")!;
    const aktif = () =>
      panel().querySelector("[data-step-state=active] h3")?.textContent;
    expect(counter).toHaveAttribute("data-value", "01-04");
    expect(title.style.transform).toMatch(/^scale\(1(\.0+)?\)$/);

    // Pembuka selesai: judul sudah header kecil.
    gulir(1);
    expect(title.style.transform).not.toMatch(/^scale\(1(\.0+)?\)$/);
    expect(aktif()).toBe("Get the data right first");

    // Langkah 3.
    gulir(1 + 2);
    expect(counter).toHaveAttribute("data-value", "03-04");
    expect(aktif()).toBe("Every door locked and tested");
    const cards = panel().querySelectorAll<HTMLElement>("[data-card]");
    expect(cards[2].style.transform).toContain("translate3d(0.00%");
    expect(cards[2].style.visibility).toBe("visible");
    expect(cards[3].style.visibility).toBe("hidden");
    // Latar panel tidak bergerak: tidak ada lapisan layar penuh yang digeser.
    expect(panel().querySelector("[data-slide]")).toBeNull();
    // Langkah sebelumnya keluar ke atas, berikutnya menunggu di bawah.
    expect(panel().querySelectorAll("[data-step-state=before]").length).toBe(2);
    expect(panel().querySelectorAll("[data-step-state=after]").length).toBe(1);

    // Jeda: 10% melewati langkah 3, tetap langkah 3 dan slide 4 belum masuk.
    gulir(1 + 2.1);
    expect(counter).toHaveAttribute("data-value", "03-04");
    expect(cards[3].style.visibility).toBe("hidden");

    // Akhir (ekor): langkah 4 ditahan.
    gulir(1 + 3 + 0.4);
    expect(counter).toHaveAttribute("data-value", "04-04");
  });

  it("satu judul h2 di tiap tampilan, hiasan disembunyikan", () => {
    const { container } = render(<ProcessSteps />);
    const [stage] = container.querySelectorAll("section > div");
    expect(
      within(stage as HTMLElement).getAllByRole("heading", { level: 2 }),
    ).toHaveLength(1);
    expect(
      stage.querySelector("[data-card]")?.closest("[aria-hidden=true]"),
    ).not.toBeNull();
    expect(container.querySelector("section")).toHaveAttribute(
      "aria-label",
      "How I build",
    );
  });

  it("menautkan repo backend publik", () => {
    render(<ProcessSteps />);
    for (const a of screen.getAllByRole("link", {
      name: /backend on GitHub/i,
    })) {
      expect(a).toHaveAttribute("href", BACKEND_REPO_URL);
      expect(a).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
  });
});

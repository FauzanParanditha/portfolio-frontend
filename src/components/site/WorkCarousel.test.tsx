import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WorkCarousel } from "@/components/site/WorkCarousel";
import type { Project } from "@/types/portfolio";
import { stubMotionMedia } from "@/test/media";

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

/**
 * Halaman tiruan: kontainer carousel di puncak dokumen, setinggi 900 + 5 × 450
 * px di layar 900 px (450 px gulir per proyek). `scrollTo`/`scrollBy`
 * menggeser posisi gulir tiruan dan memicu `scroll`, persis seperti peramban.
 */
let gulirY = 0;
const scrollTo = vi.fn((arg: ScrollToOptions) => setGulir(arg.top ?? 0));
function setGulir(y: number) {
  gulirY = Math.max(0, Math.min(5 * 450 + 2000, y));
  window.dispatchEvent(new Event("scroll"));
}
beforeEach(() => {
  stubMotionMedia();
  vi.useFakeTimers();
  gulirY = 0;
  scrollTo.mockClear();
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  vi.stubGlobal("scrollTo", scrollTo);
  vi.stubGlobal("scrollBy", (arg: ScrollToOptions) =>
    setGulir(gulirY + (arg.top ?? 0)),
  );
  Object.defineProperty(window, "scrollY", {
    configurable: true,
    get: () => gulirY,
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = this.dataset.testid === "carousel-container" ? -gulirY : 0;
      // Panggung selebar 1440 px untuk menebak kartu yang diklik.
      const panggung = this.getAttribute("aria-roledescription") === "carousel";
      return {
        top,
        bottom: top + 3150,
        left: 0,
        width: panggung ? 1440 : 0,
        height: 0,
      } as DOMRect;
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.testid === "carousel-container" ? 900 + 5 * 450 : 0;
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  push.mockReset();
});

const jalan = () => act(() => void vi.advanceTimersByTime(3000));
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

  it("gulir halaman menggeser carousel: penghitung, judul, meta ikut berganti", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const s = stage();
    const counter = within(s).getByTestId("carousel-counter");
    expect(counter).toHaveAttribute("data-value", "01-06");

    act(() => setGulir(2 * 450));
    jalan();
    expect(counter).toHaveAttribute("data-value", "03-06");
    expect(within(s).getByText("Project 3 of 6: Project 3")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    const aktif = within(s)
      .getByTestId("carousel-title")
      .querySelector('[data-title-state="in"]');
    expect(aktif?.textContent).toBe("Project\u00a03");
    expect(
      within(s).getByRole("link", { name: "View case: Project 3" }),
    ).toHaveAttribute("href", "/projects/project-3");

    // Jeda: sedikit melewati proyek 3 (10% langkah), tetap proyek 3.
    act(() => setGulir(2.1 * 450));
    jalan();
    expect(counter).toHaveAttribute("data-value", "03-06");

    // Setelah proyek terakhir halaman lanjut: kemajuan berhenti di 6.
    act(() => setGulir(5 * 450 + 1500));
    jalan();
    expect(counter).toHaveAttribute("data-value", "06-06");
  });

  it("judul: satu baris di satu wadah bertopeng; arah mengikuti gulir; tidak menumpuk", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const s = stage();
    const box = within(s).getByTestId("carousel-title");
    const mask = within(s).getByTestId("carousel-title-mask");
    expect(mask.style.overflow).toBe("clip");
    const lines = () => [...mask.querySelectorAll("[data-title-state]")];
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toHaveClass("whitespace-nowrap");

    // Maju: lama naik keluar, baru dari bawah.
    act(() => setGulir(450));
    act(() => void vi.advanceTimersByTime(400));
    expect(box).toHaveAttribute("data-dir", "up");
    expect(lines().map((l) => l.getAttribute("data-title-state"))).toEqual([
      "out",
      "in",
    ]);
    expect(lines()[1].querySelector("span")).toHaveClass("title-in-up");
    expect(lines()[0].querySelector("span")).toHaveClass("title-out-up");
    // Semua judul berada DI DALAM wadah bertopeng.
    expect(box.querySelectorAll("[data-title-state]")).toHaveLength(2);
    jalan();
    expect(lines()).toHaveLength(1);

    // Gulir cepat melewati beberapa proyek: paling banyak dua lapis.
    act(() => setGulir(5 * 450));
    act(() => void vi.advanceTimersByTime(200));
    expect(lines().length).toBeLessThanOrEqual(2);
    // Dua kali: efek React dari pergantian terakhir baru berjalan saat `act`
    // pertama selesai, lalu pewaktu pelepasan judul lama berjalan di yang kedua.
    jalan();
    jalan();
    expect(lines()).toHaveLength(1);
    expect(lines()[0].textContent).toBe("Project\u00a06");

    // Mundur: arah terbalik.
    act(() => setGulir(3 * 450));
    act(() => void vi.advanceTimersByTime(400));
    expect(box).toHaveAttribute("data-dir", "down");
    expect(mask.querySelector('[data-title-state="in"] span')).toHaveClass(
      "title-in-down",
    );
  });

  it("Next/Prev menggulir halaman ke posisi proyeknya (satu sumber kebenaran)", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const s = stage();
    const counter = within(s).getByTestId("carousel-counter");
    // Di ujung: aria-disabled (tetap bisa difokus), klik tanpa efek.
    const prev = within(s).getByRole("button", { name: "Previous project" });
    expect(prev).toHaveAttribute("aria-disabled", "true");
    expect(prev).not.toBeDisabled();
    prev.focus();
    expect(prev).toHaveFocus();
    fireEvent.click(prev);
    expect(scrollTo).not.toHaveBeenCalled();

    fireEvent.click(within(s).getByRole("button", { name: "Next project" }));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 450, behavior: "smooth" });
    jalan();
    expect(counter).toHaveAttribute("data-value", "02-06");

    fireEvent.click(
      within(s).getByRole("button", { name: "Previous project" }),
    );
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "smooth" });
    jalan();
    expect(counter).toHaveAttribute("data-value", "01-06");
  });

  it("pointer: ketuk kartu tengah membuka proyeknya; ketuk kartu samping menggulir ke sana", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const g = panggung();
    fireEvent.pointerDown(g, {
      button: 0,
      clientX: 720,
      clientY: 300,
      pointerId: 1,
    });
    fireEvent.pointerUp(g, {
      button: 0,
      clientX: 721,
      clientY: 301,
      pointerId: 1,
    });
    expect(push).toHaveBeenCalledWith("/projects/project-1");

    push.mockReset();
    // Kartu di kanan (satu jarak kartu ≈ 595 px pada panggung 1440).
    fireEvent.pointerDown(g, {
      button: 0,
      clientX: 1310,
      clientY: 300,
      pointerId: 1,
    });
    fireEvent.pointerUp(g, {
      button: 0,
      clientX: 1310,
      clientY: 300,
      pointerId: 1,
    });
    expect(push).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 450, behavior: "smooth" });
  });

  it("pointercancel (gulir tegak di layar sentuh) bukan klik", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const g = panggung();
    fireEvent.pointerDown(g, {
      button: 0,
      clientX: 720,
      clientY: 300,
      pointerId: 1,
    });
    fireEvent.pointerCancel(g, { clientX: 720, clientY: 300, pointerId: 1 });
    expect(push).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    // Pointer capture lepas juga tidak memicu apa pun dan tidak macet.
    fireEvent.pointerDown(g, {
      button: 0,
      clientX: 720,
      clientY: 300,
      pointerId: 2,
    });
    fireEvent.lostPointerCapture(g, { pointerId: 2 });
    fireEvent.pointerUp(g, {
      button: 0,
      clientX: 720,
      clientY: 300,
      pointerId: 2,
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("geser tegak lalu lepas: bukan klik, pita tidak bergerak", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const g = panggung();
    fireEvent.pointerDown(g, {
      button: 0,
      clientX: 720,
      clientY: 300,
      pointerId: 1,
    });
    fireEvent.pointerMove(g, { clientX: 722, clientY: 380, pointerId: 1 });
    fireEvent.pointerUp(g, {
      button: 0,
      clientX: 722,
      clientY: 420,
      pointerId: 1,
    });
    expect(push).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("'View case' tetap elemen yang sama (fokus tidak hilang) saat proyek berganti", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const s = stage();
    const link = within(s).getByRole("link", { name: "View case: Project 1" });
    link.focus();
    act(() => setGulir(450));
    jalan();
    const now = within(s).getByRole("link", { name: "View case: Project 2" });
    expect(now).toBe(link);
    expect(now).toHaveFocus();
    expect(now).toHaveAttribute("href", "/projects/project-2");
  });

  it.each([1, 2, 3])(
    "pita DOM untuk n=%i: tanpa bungkus, kartu tidak melompat sisi",
    (n) => {
      const list = enam.slice(0, n);
      render(<WorkCarousel projects={list} total={n} />);
      const kartu = [
        ...panggung().querySelectorAll<HTMLElement>(
          ":scope > [aria-hidden] > div",
        ),
      ];
      expect(kartu).toHaveLength(n);
      const x = (el: HTMLElement) =>
        Number(el.style.transform.match(/translate3d\((-?[\d.]+)px/)?.[1] ?? 0);
      // Di proyek 1 semua kartu lain di KANAN (tidak ada yang dibungkus ke kiri).
      kartu.forEach((k, i) => {
        if (i === 0) expect(x(k)).toBe(0);
        else expect(x(k)).toBeGreaterThan(0);
      });
      if (n === 1) {
        expect(
          screen
            .queryAllByRole("button", { name: /project$/ })
            .every((b) => b.getAttribute("aria-disabled") === "true"),
        ).toBe(true);
      }
    },
  );

  it("panah kiri/kanan saat panggung difokus; Enter membuka proyek aktif", () => {
    render(<WorkCarousel projects={enam} total={12} />);
    const g = panggung();
    fireEvent.keyDown(g, { key: "ArrowRight" });
    jalan();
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

  describe("intro saat masuk layar", () => {
    let lihat: (masuk: boolean) => void = () => {};
    beforeEach(() => {
      class IO {
        constructor(private cb: IntersectionObserverCallback) {
          lihat = (masuk) =>
            this.cb(
              [{ isIntersecting: masuk } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            );
        }
        observe() {}
        disconnect() {}
      }
      vi.stubGlobal("IntersectionObserver", IO);
      // Waktu intro dibaca dari performance.now(): ikutkan ke jam palsu.
      vi.spyOn(performance, "now").mockImplementation(() => Date.now());
      // Tampilan carousel (lg+, gerak penuh) aktif. Tanpa WebGL di jsdom,
      // pita DOM yang digambar — cukup untuk membaca posisinya.
      vi.stubGlobal("matchMedia", (q: string) => ({
        matches: true,
        media: q,
        addEventListener() {},
        removeEventListener() {},
      }));
    });
    // Kartu pertama di pita DOM: transform-nya = posisi yang digambar.
    const kartu1 = () =>
      stage().querySelector<HTMLElement>("[class*='left-1/2']")!;
    const geserX = () =>
      Number(/translate3d\((-?[\d.]+)px/.exec(kartu1().style.transform)?.[1]);

    it("pita berputar cepat lalu mendarat di proyek 1; judul tetap 01 selama berputar", () => {
      render(<WorkCarousel projects={enam} total={12} />);
      const counter = within(stage()).getByTestId("carousel-counter");
      expect(geserX()).toBeCloseTo(0);

      act(() => lihat(true));
      act(() => void vi.advanceTimersByTime(250));
      expect(Math.abs(geserX())).toBeGreaterThan(1); // sedang berputar
      expect(counter).toHaveAttribute("data-value", "01-06");

      jalan();
      expect(geserX()).toBeCloseTo(0); // mendarat di proyek 1
      expect(counter).toHaveAttribute("data-value", "01-06");
    });

    it("sekali per muat halaman", () => {
      render(<WorkCarousel projects={enam} total={12} />);
      act(() => lihat(true));
      jalan();
      act(() => lihat(true));
      act(() => void vi.advanceTimersByTime(250));
      expect(geserX()).toBeCloseTo(0);
    });

    it("tanpa intro bila masuk di tengah carousel", () => {
      render(<WorkCarousel projects={enam} total={12} />);
      act(() => setGulir(2 * 450));
      jalan();
      act(() => lihat(true));
      act(() => void vi.advanceTimersByTime(250));
      expect(within(stage()).getByTestId("carousel-counter")).toHaveAttribute(
        "data-value",
        "03-06",
      );
    });

    it("tombol Next membatalkan intro tanpa melompat dan menuju proyek 2", () => {
      render(<WorkCarousel projects={enam} total={12} />);
      act(() => lihat(true));
      act(() => void vi.advanceTimersByTime(120));
      fireEvent.click(
        within(stage()).getByRole("button", { name: "Next project" }),
      );
      jalan();
      expect(within(stage()).getByTestId("carousel-counter")).toHaveAttribute(
        "data-value",
        "02-06",
      );
    });
  });

  it("tanpa proyek: tidak dirender", () => {
    const { container } = render(<WorkCarousel projects={[]} total={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});

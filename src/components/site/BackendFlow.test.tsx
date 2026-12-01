import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BackendFlow } from "./BackendFlow";

function gerak(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("BackendFlow", () => {
  it("menggambar alur dari deskripsi proyek, dengan label gambar yang lengkap", () => {
    gerak(false);
    render(<BackendFlow href="/projects/registrar-payment-gateway" />);
    expect(
      screen.getByRole("img", {
        name: /registrar payment notice.*Go payment gateway.*PostgreSQL.*finance, internal systems, email and Telegram/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Read the case/ })).toHaveAttribute(
      "href",
      "/projects/registrar-payment-gateway",
    );
  });

  it("tanpa href (proyeknya tidak ada): tidak ada tautan yang menggantung", () => {
    gerak(false);
    render(<BackendFlow />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("tombol jeda menandai figur sebagai dijeda", () => {
    gerak(false);
    const { container } = render(<BackendFlow />);
    const figure = container.querySelector("figure")!;
    expect(figure).toHaveAttribute("data-paused", "false");
    fireEvent.click(screen.getByRole("button", { name: "Pause diagram" }));
    expect(figure).toHaveAttribute("data-paused", "true");
    expect(screen.getByRole("button", { name: "Play diagram" })).toBeVisible();
  });

  it("gerak dikurangi: tanpa titik berjalan dan tanpa tombol jeda", () => {
    gerak(true);
    const { container } = render(<BackendFlow />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector("animateMotion")).toBeNull();
  });
});

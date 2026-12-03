import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

import RootError from "./error";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

/**
 * error.tsx menangani galat publik, /auth, dan kerangka admin sekaligus.
 * Tampilan situs (`.site`) hanya untuk halaman publik; area kerja tetap
 * mengikuti tema terang/gelapnya sendiri.
 */
describe("error.tsx — tampilan per area", () => {
  it.each(["/", "/projects", "/projects/payhub"])(
    "%s: memakai tampilan situs publik",
    (path) => {
      pathname.value = path;
      const { container } = render(
        <RootError error={new Error("x")} retry={vi.fn()} />,
      );
      expect(container.querySelector(".site")).not.toBeNull();
      expect(
        screen.getByRole("heading", { name: "This page couldn't load" }),
      ).toHaveFocus();
    },
  );

  it.each(["/admin", "/admin/projects", "/auth/login"])(
    "%s: tetap memakai token tema area kerja",
    (path) => {
      pathname.value = path;
      const { container } = render(
        <RootError error={new Error("x")} retry={vi.fn()} />,
      );
      expect(container.querySelector(".site")).toBeNull();
    },
  );
});

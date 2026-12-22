import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

const login = vi.fn();
vi.mock("@/context/AdminAuthContext", () => ({
  useAdminAuth: () => ({ login }),
}));
vi.mock("@/hooks/use-guest-redirects", () => ({
  useGuestRedirect: () => {},
}));
const handleAxiosError = vi.fn();
vi.mock("@/lib/handleAxiosError", () => ({
  handleAxiosError: (e: unknown) => handleAxiosError(e),
}));

import LoginForm, { loginErrorMessage } from "@/app/auth/login/LoginForm";
import { TurnstileError } from "@/lib/turnstile";

const galatStatus = (status: number, url = "/auth/login") =>
  new AxiosError(
    "gagal",
    "ERR",
    { url, headers: new AxiosHeaders() },
    undefined,
    {
      status,
      statusText: "",
      data: {},
      headers: {},
      config: { url, headers: new AxiosHeaders() },
    },
  );

afterEach(() => {
  vi.clearAllMocks();
});

describe("loginErrorMessage", () => {
  it("memberi pesan untuk kegagalan yang memang diharapkan", () => {
    expect(loginErrorMessage(galatStatus(401))).toBe(
      "Email or password is incorrect.",
    );
    expect(loginErrorMessage(galatStatus(429))).toMatch(/Too many attempts/);
    // Tanpa response = server tidak terjangkau.
    expect(loginErrorMessage(new AxiosError("Network Error"))).toMatch(
      /Can't reach the server/,
    );
  });

  // login() memanggil POST /auth/login lalu GET /me. 401 dari /me berarti
  // kredensialnya benar tetapi cookie sesi tidak tersimpan — menyebutnya
  // "password salah" akan menyesatkan.
  it("401 dari /me dibedakan dari kredensial salah", () => {
    const pesan = loginErrorMessage(galatStatus(401, "/me"));
    expect(pesan).toMatch(/did not keep the session/);
    expect(pesan).not.toMatch(/incorrect/);
  });

  it("captcha gagal (peramban atau ditolak backend) diberi pesan sendiri", () => {
    expect(loginErrorMessage(new TurnstileError("load"))).toMatch(
      /could not load/,
    );
    const ditolak = galatStatus(403);
    ditolak.response!.data = {
      error: { message: "captcha verification failed", code: "FORBIDDEN" },
    };
    expect(loginErrorMessage(ditolak)).toBe(
      "The security check failed. Please try again.",
    );
  });

  it("null untuk galat lain, supaya ditangani penangan umum", () => {
    expect(loginErrorMessage(galatStatus(500))).toBeNull();
    expect(loginErrorMessage(new Error("lain"))).toBeNull();
  });
});

describe("LoginForm", () => {
  it("label terhubung ke input, dan tombol lihat-password bisa dicapai keyboard", async () => {
    render(<LoginForm />);

    expect(screen.getByLabelText(/^Email/)).toHaveAttribute("type", "email");
    const sandi = screen.getByLabelText(/^Password/);
    expect(sandi).toHaveAttribute("type", "password");
    expect(sandi).toHaveAttribute("autocomplete", "current-password");

    const lihat = screen.getByRole("button", { name: "Show password" });
    expect(lihat).not.toHaveAttribute("tabindex", "-1");
    await userEvent.click(lihat);
    expect(sandi).toHaveAttribute("type", "text");
    // Nama tombolnya sendiri yang berganti (tanpa aria-pressed, yang akan
    // terbaca ganda: "Hide password, pressed").
    const sembunyi = screen.getByRole("button", { name: "Hide password" });
    expect(sembunyi).not.toHaveAttribute("aria-pressed");
  });

  it("form kosong: pesan muncul di bawah tiap field, fokus ke yang pertama, tanpa memanggil server", async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const email = screen.getByLabelText(/^Email/);
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Enter a valid email address.");
    expect(screen.getByLabelText(/^Password/)).toHaveAccessibleDescription(
      "Enter your password.",
    );
    expect(email).toHaveFocus();
    expect(login).not.toHaveBeenCalled();
  });

  it("kredensial salah: pesan tampil di dalam form sebagai alert, bukan hanya toast", async () => {
    login.mockRejectedValueOnce(galatStatus(401));
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText(/^Email/), "admin@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), "salah-sandi");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Argumen ketiga = token captcha; undefined karena site key kosong di test.
    expect(login).toHaveBeenCalledWith(
      "admin@example.com",
      "salah-sandi",
      undefined,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email or password is incorrect.",
    );
    expect(handleAxiosError).not.toHaveBeenCalled();
    // Tombol kembali bisa dipakai untuk mencoba lagi.
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("galat tak terduga diserahkan ke penangan umum", async () => {
    login.mockRejectedValueOnce(galatStatus(500));
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText(/^Email/), "admin@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), "apa-saja");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await vi.waitFor(() => expect(handleAxiosError).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

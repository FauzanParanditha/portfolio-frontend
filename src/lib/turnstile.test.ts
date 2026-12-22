import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TURNSTILE_SCRIPT_URL,
  TurnstileError,
  captchaErrorMessage,
  loadTurnstile,
  resetTurnstileLoaderForTests,
} from "@/lib/turnstile";

function apiError(status: number, message: string): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(
    "x",
    "ERR_BAD_REQUEST",
    config,
    {},
    {
      status,
      statusText: "",
      headers: {},
      config,
      data: {
        error: {
          message,
          code: status === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
        },
      },
    },
  );
}

describe("captchaErrorMessage", () => {
  it("skrip tidak termuat: sarankan cek koneksi/pemblokir konten", () => {
    expect(captchaErrorMessage(new TurnstileError("load"))).toMatch(
      /could not load/,
    );
  });

  it.each(["challenge", "timeout"] as const)("tantangan %s: coba lagi", (r) => {
    expect(captchaErrorMessage(new TurnstileError(r))).toMatch(
      /did not finish/,
    );
  });

  it("403 captcha dari backend", () => {
    expect(
      captchaErrorMessage(apiError(403, "captcha verification failed")),
    ).toBe("The security check failed. Please try again.");
  });

  it("503 captcha dari backend", () => {
    expect(
      captchaErrorMessage(
        apiError(
          503,
          "captcha verification is unavailable, please try again later",
        ),
      ),
    ).toMatch(/unavailable right now/);
  });

  it("galat lain (403 bukan captcha, 503 SMTP, non-axios) bukan urusan captcha", () => {
    expect(
      captchaErrorMessage(apiError(403, "forbidden: missing role")),
    ).toBeNull();
    expect(
      captchaErrorMessage(apiError(503, "email service unavailable")),
    ).toBeNull();
    expect(captchaErrorMessage(new Error("x"))).toBeNull();
  });
});

describe("loadTurnstile", () => {
  afterEach(() => {
    resetTurnstileLoaderForTests();
    delete window.turnstile;
    document.head
      .querySelectorAll(`script[src="${TURNSTILE_SCRIPT_URL}"]`)
      .forEach((s) => s.remove());
  });

  const scripts = () =>
    document.head.querySelectorAll<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_URL}"]`,
    );

  it("menyisipkan skrip sekali saja dan selesai saat skrip termuat", async () => {
    const a = loadTurnstile();
    const b = loadTurnstile();
    expect(scripts()).toHaveLength(1);

    const api = {
      render: vi.fn(),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    window.turnstile = api;
    scripts()[0].onload?.(new Event("load"));

    await expect(a).resolves.toBe(api);
    await expect(b).resolves.toBe(api);
  });

  it("gagal termuat: ditolak dengan TurnstileError, lalu boleh dicoba lagi", async () => {
    const a = loadTurnstile();
    scripts()[0].onerror?.(new Event("error"));
    await expect(a).rejects.toBeInstanceOf(TurnstileError);

    loadTurnstile().catch(() => {});
    expect(scripts()).toHaveLength(2);
  });
});

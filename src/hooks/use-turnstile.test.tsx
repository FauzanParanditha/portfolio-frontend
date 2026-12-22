import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTurnstile } from "@/hooks/use-turnstile";
import {
  TurnstileError,
  resetTurnstileLoaderForTests,
  type TurnstileRenderOptions,
} from "@/lib/turnstile";

/** window.turnstile tiruan: menyimpan opsi render dan mencatat panggilan. */
function fakeTurnstile() {
  let options: TurnstileRenderOptions | null = null;
  const api = {
    render: vi.fn((_el: HTMLElement, opts: TurnstileRenderOptions) => {
      options = opts;
      return "widget-1";
    }),
    execute: vi.fn(),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  window.turnstile = api;
  return { api, opts: () => options! };
}

function renderTurnstile(siteKey = "site-key-uji") {
  const hook = renderHook(() => useTurnstile("contact", siteKey));
  // Pasang container seperti <div ref={container} /> di form.
  act(() => hook.result.current.container(document.createElement("div")));
  return hook;
}

describe("useTurnstile", () => {
  beforeEach(() => resetTurnstileLoaderForTests());
  afterEach(() => {
    delete window.turnstile;
    vi.useRealTimers();
  });

  it("site key kosong: tanpa token dan tanpa memuat skrip", async () => {
    const { result } = renderTurnstile("");
    await expect(result.current.getToken()).resolves.toBeUndefined();
    expect(result.current.enabled).toBe(false);
  });

  it("merender widget tak terlihat dengan action form lalu mengembalikan token", async () => {
    const { api, opts } = fakeTurnstile();
    const { result } = renderTurnstile();

    const token = result.current.getToken();
    await vi.waitFor(() =>
      expect(api.execute).toHaveBeenCalledWith("widget-1"),
    );
    expect(opts()).toMatchObject({
      sitekey: "site-key-uji",
      action: "contact",
      execution: "execute",
      appearance: "interaction-only",
    });

    opts().callback("tok-1");
    await expect(token).resolves.toBe("tok-1");
    expect(api.reset).not.toHaveBeenCalled();
  });

  it("token sekali pakai: kiriman berikutnya me-reset widget dulu", async () => {
    const { api, opts } = fakeTurnstile();
    const { result } = renderTurnstile();

    const first = result.current.getToken();
    await vi.waitFor(() => expect(api.execute).toHaveBeenCalledTimes(1));
    opts().callback("tok-1");
    await first;

    const second = result.current.getToken();
    await vi.waitFor(() => expect(api.execute).toHaveBeenCalledTimes(2));
    expect(api.reset).toHaveBeenCalledWith("widget-1");
    expect(api.render).toHaveBeenCalledTimes(1);
    opts().callback("tok-2");
    await expect(second).resolves.toBe("tok-2");
  });

  it("tantangan gagal: ditolak dengan TurnstileError", async () => {
    const { api, opts } = fakeTurnstile();
    const { result } = renderTurnstile();

    const token = result.current.getToken();
    await vi.waitFor(() => expect(api.execute).toHaveBeenCalled());
    opts()["error-callback"]();
    await expect(token).rejects.toEqual(new TurnstileError("challenge"));
  });

  it("dilepas: widget dihapus", async () => {
    const { api } = fakeTurnstile();
    const { result, unmount } = renderTurnstile();

    act(() => result.current.prepare());
    await vi.waitFor(() => expect(api.render).toHaveBeenCalled());
    unmount();
    expect(api.remove).toHaveBeenCalledWith("widget-1");
  });

  it("<div> diganti (form diganti pesan sukses lalu tampil lagi): widget baru, bukan reset widget lama", async () => {
    const { api, opts } = fakeTurnstile();
    const { result } = renderTurnstile();

    const first = result.current.getToken();
    await vi.waitFor(() => expect(api.execute).toHaveBeenCalledTimes(1));
    opts().callback("tok-1");
    await first;

    // React memanggil callback ref dengan null saat <div> dilepas.
    act(() => result.current.container(null));
    expect(api.remove).toHaveBeenCalledWith("widget-1");

    act(() => result.current.container(document.createElement("div")));
    const second = result.current.getToken();
    await vi.waitFor(() => expect(api.execute).toHaveBeenCalledTimes(2));
    expect(api.render).toHaveBeenCalledTimes(2);
    expect(api.reset).not.toHaveBeenCalled();
    opts().callback("tok-2");
    await expect(second).resolves.toBe("tok-2");
  });

  it("<div> dilepas saat menunggu token: pemanggil ditolak, tidak menggantung", async () => {
    const { api } = fakeTurnstile();
    const { result } = renderTurnstile();

    const token = result.current.getToken();
    await vi.waitFor(() => expect(api.execute).toHaveBeenCalled());
    act(() => result.current.container(null));
    await expect(token).rejects.toEqual(new TurnstileError("challenge"));
  });
});

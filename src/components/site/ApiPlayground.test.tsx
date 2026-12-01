import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toPreview } from "@/lib/jsonPreview";
import {
  ApiPlayground,
  buildPath,
  COOLDOWN_MS,
  displayBase,
  type PlaygroundResponse,
  TIMEOUT_MS,
} from "./ApiPlayground";

const BASE = "http://api.test/api/v1";

const awal: PlaygroundResponse = {
  path: "/projects?featured=true&page=1&limit=6",
  status: 200,
  ms: null,
  bytes: 2048,
  items: "2 items",
  preview: toPreview({ data: [{ slug: "payhub" }, { slug: "ppnd-portal" }] }),
};

function setup(initial: PlaygroundResponse | null = awal) {
  return render(
    <ApiPlayground
      initial={initial}
      tags={["Go", "Next.js"]}
      projects={[
        { slug: "payhub", title: "Payhub" },
        { slug: "ppnd-portal", title: "PPND Portal" },
      ]}
      apiBase={BASE}
    />,
  );
}

/** Respons tiruan secukupnya untuk komponen (status, isi, header). */
function respons(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return {
    status,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    headers: new Headers(headers),
  } as unknown as Response;
}

const send = () => screen.getByRole("button", { name: /send/i });
const pill = () => document.querySelector("[data-status]");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ApiPlayground", () => {
  it("muat awal: menampilkan respons dari server tanpa memanggil fetch", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setup();
    expect(pill()).toHaveTextContent("200 OK");
    expect(screen.getByText(/prerendered · 2 items · 2\.0 kB/)).toBeVisible();
    expect(screen.getByText('"ppnd-portal"')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("baris permintaan memperlihatkan URL lengkap sesuai pilihan", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const user = userEvent.setup();
    setup();
    const url = screen.getByRole("status", { name: "Request URL" });
    expect(url).toHaveTextContent("/api/v1/projects?featured=true");

    await user.click(screen.getByRole("radio", { name: "Go" }));
    expect(url).toHaveTextContent("/api/v1/projects?tag=Go&featured=true");

    await user.click(screen.getByRole("switch", { name: "featured" }));
    await user.type(
      screen.getByRole("searchbox", { name: "Search (q)" }),
      "pay",
    );
    expect(url).toHaveTextContent("/api/v1/projects?tag=Go&q=pay");

    await user.click(screen.getByRole("radio", { name: "/healthz" }));
    expect(url).toHaveTextContent("/api/v1/healthz");
  });

  it("Send mengirim GET sungguhan ke URL pilihan, tanpa kredensial", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        respons(200, { data: [{ slug: "a" }], meta: { total: 1 } }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    setup();

    await user.click(screen.getByRole("radio", { name: "Go" }));
    await user.click(send());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/projects?tag=Go&featured=true`);
    expect(init).toMatchObject({ method: "GET", credentials: "omit" });
    expect(init.signal).toBeInstanceOf(AbortSignal);

    expect(await screen.findByText(/\d+ ms · 1 item · /)).toBeInTheDocument();
    expect(pill()).toHaveTextContent("200 OK");
    // Yang diumumkan hanya ringkasan, bukan JSON-nya.
    expect(screen.getByText(/^200 OK, \d+ ms, 1 item$/)).toHaveAttribute(
      "aria-live",
      "polite",
    );
    // Fokus tetap di tombol Send.
    expect(send()).toHaveFocus();
  });

  it("slug yang tidak ada: 404 tampil wajar beserta isi galatnya", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respons(404, {
          error: { code: "NOT_FOUND", message: "project not found" },
        }),
      ),
    );
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("radio", { name: "/projects/:slug" }));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "slug" }),
      "ppnd-portal",
    );
    await user.click(send());

    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
      `${BASE}/projects/ppnd-portal`,
    );
    expect(await screen.findByText("404 Not Found")).toBeInTheDocument();
    expect(screen.getByText('"project not found"')).toBeInTheDocument();
  });

  it("429: ditampilkan sebagai batas laju, dengan Retry-After", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          respons(
            429,
            { error: { code: "TOO_MANY_REQUESTS" } },
            { "Retry-After": "30" },
          ),
        ),
    );
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("radio", { name: "/healthz" }));
    await user.click(send());

    expect(
      await screen.findByText("429 Too Many Requests"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Rate limited by the API.*Try again in 30 s\./),
    ).toBeVisible();
  });

  it("gagal jaringan: keadaan tenang, bukan crash", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );
    const user = userEvent.setup();
    setup();
    await user.click(send());
    expect(await screen.findByText("Network error")).toBeInTheDocument();
    expect(screen.getByText(/did not reach the API/)).toBeInTheDocument();
  });

  it("batas waktu: permintaan dibatalkan setelah TIMEOUT_MS", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) => {
        signal = init.signal ?? undefined;
        return new Promise((_resolve, reject) =>
          signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          ),
        );
      }),
    );
    setup();
    fireEvent.click(send());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    });
    expect(signal?.aborted).toBe(true);
    expect(screen.getByText("Timed out")).toBeInTheDocument();
  });

  it("tombol nonaktif selama permintaan berjalan dan selama jeda", async () => {
    vi.useFakeTimers();
    let selesai: (r: Response) => void = () => {};
    const fetchMock = vi.fn(
      () => new Promise<Response>((resolve) => (selesai = resolve)),
    );
    vi.stubGlobal("fetch", fetchMock);
    setup();

    fireEvent.click(send());
    expect(send()).toHaveAttribute("aria-disabled", "true");
    expect(send()).toHaveTextContent("Sending…");
    fireEvent.click(send());
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Respons datang cepat: tombol tetap tertahan sampai jeda minimal lewat.
    await act(async () => {
      selesai(respons(200, { data: [] }));
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(send()).toHaveAttribute("aria-disabled", "true");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COOLDOWN_MS);
    });
    expect(send()).toHaveAttribute("aria-disabled", "false");
  });

  it("permintaan yang berjalan dibatalkan saat komponen dilepas", () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) => {
        signal = init.signal ?? undefined;
        return new Promise(() => {});
      }),
    );
    const { unmount } = setup();
    fireEvent.click(send());
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it("tanpa respons awal: petunjuk untuk menekan Send", () => {
    vi.stubGlobal("fetch", vi.fn());
    setup(null);
    expect(screen.getByText("No response yet. Press Send.")).toBeVisible();
  });
});

describe("buildPath & displayBase", () => {
  const dasar = {
    endpoint: "projects" as const,
    tag: "",
    featured: false,
    q: "",
    slug: "",
  };

  it("menyusun query hanya dari filter yang diisi", () => {
    expect(buildPath(dasar)).toBe("/projects");
    expect(buildPath({ ...dasar, tag: "Tailwind CSS", featured: true })).toBe(
      "/projects?tag=Tailwind+CSS&featured=true",
    );
    expect(buildPath({ ...dasar, q: "  " })).toBe("/projects");
    expect(buildPath({ ...dasar, endpoint: "project", slug: "a b" })).toBe(
      "/projects/a%20b",
    );
    expect(buildPath({ ...dasar, endpoint: "tags" })).toBe("/tags");
  });

  it("basis ditampilkan sebagai path, baik URL penuh maupun relatif", () => {
    expect(displayBase("https://example.test/api/v1/")).toBe("/api/v1");
    expect(displayBase("/api/v1")).toBe("/api/v1");
  });
});

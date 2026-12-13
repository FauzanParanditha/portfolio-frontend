import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getAssistantStatus,
  parseAssistantStatus,
} from "@/lib/server/assistant";

describe("parseAssistantStatus", () => {
  it("aktif dan menerima chat → online dengan nama dari jawaban", () => {
    expect(
      parseAssistantStatus({
        enabled: true,
        canChat: true,
        assistantName: " Friday ",
        messages: [{ role: "visitor", text: "rahasia" }],
      }),
    ).toEqual({ name: "Friday", online: true });
  });

  it("enabled tanpa canChat → online", () => {
    expect(parseAssistantStatus({ enabled: true })).toEqual({
      name: "Friday",
      online: true,
    });
  });

  it.each([
    [{ enabled: false, assistantName: "Friday" }],
    [{ enabled: true, canChat: false, assistantName: "Friday" }],
  ])("tidak menerima chat → offline (%o)", (raw) => {
    expect(parseAssistantStatus(raw)?.online).toBe(false);
  });

  it("nama kosong atau terlalu panjang → nama bawaan", () => {
    expect(
      parseAssistantStatus({ enabled: true, assistantName: "" })?.name,
    ).toBe("Friday");
    expect(
      parseAssistantStatus({ enabled: true, assistantName: "x".repeat(41) })
        ?.name,
    ).toBe("Friday");
  });

  it.each([null, undefined, "teks", 42, [], {}, { enabled: "ya" }])(
    "bentuk tak dikenal %o → null",
    (raw) => {
      expect(parseAssistantStatus(raw)).toBeNull();
    },
  );
});

describe("getAssistantStatus", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("membaca endpoint status publik halaman asisten", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ enabled: true, assistantName: "Friday" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAssistantStatus()).resolves.toEqual({
      name: "Friday",
      online: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://paranditha.ai.id/api/publik/status",
      expect.objectContaining({ next: { revalidate: 300 } }),
    );
  });

  it("status non-2xx → null, tidak melempar", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("x", { status: 503 })),
    );
    await expect(getAssistantStatus()).resolves.toBeNull();
  });

  it("jaringan gagal → null, tidak melempar", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    await expect(getAssistantStatus()).resolves.toBeNull();
  });
});

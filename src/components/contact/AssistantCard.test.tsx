import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantCard } from "@/components/contact/AssistantCard";

const ASSISTANT_URL = "https://paranditha.ai.id";

describe("AssistantCard", () => {
  let openMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    openMock = vi.fn();
    vi.stubGlobal("open", openMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubClipboard(writeText: (text: string) => Promise<void>) {
    const spy = vi.fn(writeText);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: spy },
      configurable: true,
    });
    return spy;
  }

  it("mengirim pertanyaan: disalin ke clipboard lalu halaman asisten dibuka di tab baru", async () => {
    const user = userEvent.setup();
    render(<AssistantCard name="Friday" online />);
    // userEvent memasang clipboard tiruannya sendiri; ganti setelah setup.
    const writeText = stubClipboard(() => Promise.resolve());

    await user.type(
      screen.getByLabelText("Your question for Friday"),
      "  Pernah pakai Go?  ",
    );
    await user.click(
      screen.getByRole("button", {
        name: "Ask Friday on paranditha.ai.id (opens in a new tab)",
      }),
    );

    expect(writeText).toHaveBeenCalledWith("Pernah pakai Go?");
    expect(openMock).toHaveBeenCalledWith(
      ASSISTANT_URL,
      "_blank",
      "noopener,noreferrer",
    );
    // Clipboard ditulis sebelum tab dibuka (fokus belum pindah).
    expect(writeText.mock.invocationCallOrder[0]).toBeLessThan(
      openMock.mock.invocationCallOrder[0],
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Question copied — paste it into the chat on paranditha.ai.id.",
    );
  });

  it("tanpa pertanyaan: hanya membuka halaman asisten", async () => {
    const user = userEvent.setup();
    render(<AssistantCard />);
    const writeText = stubClipboard(() => Promise.resolve());

    await user.click(screen.getByRole("button", { name: /^Ask Friday on/ }));

    expect(writeText).not.toHaveBeenCalled();
    expect(openMock).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "paranditha.ai.id opened in a new tab.",
      ),
    );
  });

  it("clipboard ditolak: tab tetap dibuka, pesan tidak mengaku sudah menyalin", async () => {
    const user = userEvent.setup();
    render(<AssistantCard />);
    stubClipboard(() => Promise.reject(new Error("denied")));

    await user.type(screen.getByLabelText(/Your question/), "Halo");
    await user.keyboard("{Enter}");

    expect(openMock).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "paranditha.ai.id opened in a new tab.",
      ),
    );
  });

  it("tautan cadangan tanpa JavaScript membuka halaman asisten di tab baru", () => {
    render(<AssistantCard />);
    const link = screen.getByRole("link", { name: /Open paranditha\.ai\.id/ });
    expect(link).toHaveAttribute("href", ASSISTANT_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("status: online, offline, atau tidak diketahui (tanpa titik)", () => {
    const { rerender } = render(<AssistantCard name="Friday" online />);
    expect(screen.getByText("Friday is available")).toBeInTheDocument();

    rerender(<AssistantCard name="Friday" online={false} />);
    expect(screen.getByText("Friday is offline")).toBeInTheDocument();

    rerender(<AssistantCard name="Friday" online={null} />);
    expect(screen.queryByText(/is (available|offline)/)).toBeNull();
  });

  it("nama asisten dari status dipakai di teks dan label", () => {
    render(<AssistantCard name="Jarvis" online />);
    expect(screen.getByLabelText("Your question for Jarvis")).toHaveAttribute(
      "maxLength",
      "500",
    );
    expect(
      screen.getByText(/Jarvis answers questions about my projects/),
    ).toBeInTheDocument();
  });
});

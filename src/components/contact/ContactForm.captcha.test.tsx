import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockToast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  toast: (...args: unknown[]) => mockToast(...args),
}));
vi.mock("@/lib/axios/public", () => ({ default: { post: vi.fn() } }));

const getToken = vi.fn<() => Promise<string | undefined>>();
vi.mock("@/hooks/use-turnstile", () => ({
  useTurnstile: () => ({
    container: () => {},
    prepare: () => {},
    getToken: () => getToken(),
    enabled: true,
  }),
}));

import { ContactForm } from "@/components/contact/ContactForm";
import publicClient from "@/lib/axios/public";
import { TurnstileError } from "@/lib/turnstile";

const post = vi.mocked(publicClient.post);

async function isiDanKirim() {
  const user = userEvent.setup();
  render(<ContactForm />);
  await user.type(screen.getByLabelText("Name"), "Budi");
  await user.type(screen.getByLabelText("Email"), "budi@example.com");
  await user.type(screen.getByLabelText("Subject"), "Halo");
  await user.type(screen.getByLabelText("Message"), "Pesan uji");
  await user.click(screen.getByRole("button", { name: /submit/i }));
}

describe("ContactForm — captcha", () => {
  afterEach(() => vi.clearAllMocks());

  it("token captcha ikut dikirim di field turnstileToken", async () => {
    getToken.mockResolvedValueOnce("tok-123");
    post.mockResolvedValueOnce({ data: {} });

    await isiDanKirim();

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/contact-messages",
        {
          name: "Budi",
          email: "budi@example.com",
          subject: "Halo",
          message: "Pesan uji",
          turnstileToken: "tok-123",
        },
        { skipErrorToast: true },
      ),
    );
  });

  it("captcha tidak termuat: tidak mengirim, satu toast penjelasan", async () => {
    getToken.mockRejectedValueOnce(new TurnstileError("load"));

    await isiDanKirim();

    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(1));
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Security check failed.",
        description: expect.stringMatching(/could not load/),
      }),
    );
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /submit/i })).toBeEnabled();
  });

  it("backend menolak captcha (403): satu toast captcha, bukan 'Transmission Failed'", async () => {
    getToken.mockResolvedValueOnce("tok-basi");
    const config = { headers: new AxiosHeaders() };
    post.mockRejectedValueOnce(
      new AxiosError(
        "Forbidden",
        "ERR_BAD_REQUEST",
        config,
        {},
        {
          status: 403,
          statusText: "Forbidden",
          headers: {},
          config,
          data: {
            error: {
              message: "captcha verification failed",
              code: "FORBIDDEN",
            },
          },
        },
      ),
    );

    await isiDanKirim();

    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(1));
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Security check failed.",
        description: "The security check failed. Please try again.",
      }),
    );
  });
});

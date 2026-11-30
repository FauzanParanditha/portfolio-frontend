import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ContactMessage } from "@/types/contact";

// Mock hook data agar komponen dirender tanpa jaringan/SWR.
const mockUseAdminContactMessages = vi.fn();
vi.mock("@/hooks/use-admin-contact-messages", () => ({
  useAdminContactMessages: (...args: unknown[]) =>
    mockUseAdminContactMessages(...args),
}));

// Toast tidak relevan untuk smoke test — cukup no-op.
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import AdminContactMessages from "@/app/admin/contact-messages/page";

// Nilai balik hook default (bisa di-override tiap test).
function hookReturn(overrides: Record<string, unknown> = {}) {
  return {
    messages: [],
    meta: undefined,
    isLoading: false,
    error: undefined,
    markRead: vi.fn(),
    deleteOne: vi.fn(),
    refresh: vi.fn(),
    ...overrides,
  };
}

const unreadMessage: ContactMessage = {
  id: "msg-1",
  name: "Budi Santoso",
  email: "budi@example.com",
  subject: "Pertanyaan proyek",
  message: "Halo, saya tertarik bekerja sama.",
  isRead: false,
  createdAt: "2026-07-01T10:00:00Z",
};

describe("Halaman AdminContactMessages", () => {
  beforeEach(() => {
    mockUseAdminContactMessages.mockReturnValue(hookReturn());
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("merender judul dan kontrol filter", () => {
    render(<AdminContactMessages />);

    expect(
      screen.getByRole("heading", { name: "Messages" }),
    ).toBeInTheDocument();
    // Tab filter status tersedia.
    expect(screen.getByRole("button", { name: "Unread" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Read" })).toBeInTheDocument();
  });

  it("menampilkan empty state saat tidak ada pesan", () => {
    render(<AdminContactMessages />);

    expect(screen.getByText("No messages yet")).toBeInTheDocument();
  });

  it("menampilkan skeleton loading (tanpa empty state) saat memuat", () => {
    mockUseAdminContactMessages.mockReturnValue(
      hookReturn({ isLoading: true }),
    );
    render(<AdminContactMessages />);

    expect(screen.queryByText("No messages yet")).not.toBeInTheDocument();
  });

  it("menampilkan pesan error saat gagal memuat", () => {
    mockUseAdminContactMessages.mockReturnValue(
      hookReturn({ error: new Error("boom") }),
    );
    render(<AdminContactMessages />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Messages could not be loaded",
    );
  });

  it("merender daftar pesan dengan badge 'Belum dibaca' dan tombol aksi", () => {
    mockUseAdminContactMessages.mockReturnValue(
      hookReturn({
        messages: [unreadMessage],
        meta: { total: 1, totalPages: 1 },
      }),
    );
    render(<AdminContactMessages />);

    // Detail pesan tampil.
    expect(screen.getByText("Budi Santoso")).toBeInTheDocument();
    expect(screen.getByText("Pertanyaan proyek")).toBeInTheDocument();
    // Badge status "Belum dibaca" muncul untuk pesan yang belum dibaca.
    // Teks "Belum dibaca" juga dipakai tab filter (button), jadi kita pastikan
    // ada yang berupa badge (span), bukan hanya tombol filter.
    const belumDibaca = screen.getAllByText("Unread");
    expect(belumDibaca.some((el) => el.tagName === "SPAN")).toBe(true);
    // Tombol aksi (tandai dibaca & hapus) tersedia via aria-label.
    expect(
      screen.getByRole("button", {
        name: "Mark the message from Budi Santoso as read",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Delete the message from Budi Santoso",
      }),
    ).toBeInTheDocument();
  });

  // Kejadian di produksi: kotak masuk KOSONG. Backend menghitung totalPages =
  // ceil(total / limit) = 0, sedangkan halaman menjaga `page > totalPages`
  // dengan setPage saat render — untuk 0 penjaga itu selalu benar, React
  // berhenti dengan "Too many re-renders", dan yang terlihat hanyalah layar
  // galat. Test lain memakai `meta: undefined`, jadi tidak pernah menyentuhnya.
  it("kotak masuk kosong dengan totalPages 0 dari backend tetap tampil", () => {
    mockUseAdminContactMessages.mockReturnValue(
      hookReturn({
        messages: [],
        meta: {
          total: 0,
          totalPages: 0,
          page: 1,
          limit: 10,
          hasMore: false,
          q: "",
        },
      }),
    );

    expect(() => render(<AdminContactMessages />)).not.toThrow();
    expect(screen.getByText("No messages yet")).toBeInTheDocument();
    // Halaman tidak boleh ikut turun ke 0: backend menolak page=0.
    for (const [params] of mockUseAdminContactMessages.mock.calls) {
      expect(params).toMatchObject({ page: 1 });
    }
  });

  it("tombol Next membuka halaman 2 walau datanya belum tiba", async () => {
    const pesan = Array.from({ length: 10 }, (_, i) => ({
      ...unreadMessage,
      id: `msg-${i}`,
    }));
    mockUseAdminContactMessages.mockImplementation(
      (params: { page: number }) =>
        params.page === 1
          ? hookReturn({
              messages: pesan,
              meta: {
                total: 11,
                totalPages: 2,
                page: 1,
                limit: 10,
                hasMore: true,
                q: "",
              },
            })
          : // Begitulah SWR untuk kunci yang baru: belum ada data, jadi meta
            // kosong selama halaman 2 dimuat.
            hookReturn({ messages: [], meta: undefined, isLoading: true }),
    );
    const user = userEvent.setup();
    render(<AdminContactMessages />);

    await user.click(screen.getByRole("button", { name: "Next" }));

    // Dulu meta yang kosong dibaca sebagai "hanya ada 1 halaman" dan nomor
    // halaman langsung dikembalikan ke 1: halaman 2 tidak pernah diminta.
    expect(mockUseAdminContactMessages).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 }),
    );
  });
});

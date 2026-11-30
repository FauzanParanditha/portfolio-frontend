import { act, renderHook, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

const adminGet = vi.fn();
const adminPost = vi.fn();
const publicPost = vi.fn();
vi.mock("@/lib/axios/admin", () => ({
  default: {
    get: (...a: unknown[]) => adminGet(...a),
    post: (...a: unknown[]) => adminPost(...a),
  },
}));
vi.mock("@/lib/axios/public", () => ({
  default: { post: (...a: unknown[]) => publicPost(...a) },
}));

import { AdminAuthProvider, useAdminAuth } from "@/context/AdminAuthContext";

const galat = (status?: number) =>
  new AxiosError(
    "gagal",
    "ERR",
    undefined,
    undefined,
    status === undefined
      ? undefined
      : {
          status,
          statusText: "",
          data: {},
          headers: {},
          config: { headers: new AxiosHeaders() },
        },
  );

const admin = {
  id: "u1",
  name: "Fauzan",
  email: "a@example.com",
  role: "admin",
};

const pasang = () =>
  renderHook(() => useAdminAuth(), { wrapper: AdminAuthProvider });

afterEach(() => {
  vi.clearAllMocks();
});

describe("AdminAuthProvider — pemeriksaan sesi", () => {
  it("/me berhasil → masuk; pemeriksaan pasif tidak memicu toast interceptor", async () => {
    adminGet.mockResolvedValueOnce({ data: { data: admin } });
    const { result } = pasang();
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.unreachable).toBe(false);
    expect(adminGet).toHaveBeenCalledWith("/me", { skipErrorToast: true });
  });

  it("/me 401 → tanpa sesi, BUKAN tak terjangkau", async () => {
    adminGet.mockRejectedValueOnce(galat(401));
    const { result } = pasang();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.unreachable).toBe(false);
  });

  // Dua keadaan ini dulu disamakan dengan "tanpa sesi", sehingga layout admin
  // mengalihkan ke login padahal cookie masih ada.
  it.each([
    ["jaringan/timeout (tanpa response)", undefined],
    ["503", 503],
  ])("/me gagal karena %s → tak terjangkau", async (_nama, status) => {
    adminGet.mockRejectedValueOnce(galat(status));
    const { result } = pasang();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.unreachable).toBe(true);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("retry mengulang pemeriksaan dan memulihkan sesi", async () => {
    adminGet.mockRejectedValueOnce(galat());
    const { result } = pasang();
    await waitFor(() => expect(result.current.unreachable).toBe(true));

    adminGet.mockResolvedValueOnce({ data: { data: admin } });
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.unreachable).toBe(false);
    expect(adminGet).toHaveBeenCalledTimes(2);
  });
});

describe("AdminAuthProvider — login", () => {
  // Form login menampilkan galatnya sendiri. Tanpa skipErrorToast di KEDUA
  // panggilan, satu kegagalan memunculkan dua pesan.
  it("kedua panggilan memakai skipErrorToast", async () => {
    adminGet.mockRejectedValueOnce(galat(401)); // pemeriksaan awal
    const { result } = pasang();
    await waitFor(() => expect(result.current.loading).toBe(false));

    publicPost.mockResolvedValueOnce({ data: {} });
    adminGet.mockResolvedValueOnce({ data: { data: admin } });
    await act(() => result.current.login("a@example.com", "sandi"));

    expect(publicPost).toHaveBeenCalledWith(
      "/auth/login",
      { email: "a@example.com", password: "sandi" },
      { withCredentials: true, skipErrorToast: true },
    );
    expect(adminGet).toHaveBeenLastCalledWith("/me", { skipErrorToast: true });
    expect(result.current.isAuthenticated).toBe(true);
  });

  it("login ditolak → galat diteruskan ke pemanggil, tetap tanpa sesi", async () => {
    adminGet.mockRejectedValueOnce(galat(401));
    const { result } = pasang();
    await waitFor(() => expect(result.current.loading).toBe(false));

    publicPost.mockRejectedValueOnce(galat(401));
    let tertangkap: unknown;
    await act(async () => {
      try {
        await result.current.login("a@example.com", "salah");
      } catch (e) {
        tertangkap = e;
      }
    });

    expect(tertangkap).toMatchObject({ response: { status: 401 } });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.loading).toBe(false);
  });
});

import { toast } from "@/hooks/use-toast";
import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from "axios";

// Envelope error backend: { error: { message, code, details }, requestId }.
// `message` di tingkat atas dipertahankan sebagai cadangan untuk respons lama
// atau proxy yang tidak memakai envelope.
type ApiErrorResponse = {
  error?: { message?: string; code?: string; details?: unknown };
  message?: string;
  requestId?: string;
};

// Auth admin memakai HttpOnly cookie `access_token` yang di-set backend.
// JS TIDAK membaca/menulis token — browser mengirim cookie otomatis lewat
// `withCredentials: true`. Tidak ada Authorization header manual.
const adminClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: 30000,
});

const refreshAxios = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: 15000,
});

let refreshingPromise: Promise<boolean> | null = null;

// Rotasi cookie: cookie dikirim otomatis (withCredentials), backend membalas
// Set-Cookie baru. Tidak perlu melampirkan token via JS.
async function refreshSession(): Promise<boolean> {
  try {
    await refreshAxios.post("/auth/refresh");
    return true;
  } catch {
    return false;
  }
}

// Best-effort: minta backend menghapus cookie (HttpOnly, tak bisa dihapus JS).
async function logoutSession(): Promise<void> {
  try {
    await refreshAxios.post("/auth/logout");
  } catch {
    // diabaikan — kita tetap arahkan ke login
  }
}

adminClient.interceptors.response.use(
  (res: AxiosResponse) => res,
  async (error: AxiosError<ApiErrorResponse>) => {
    if (typeof window === "undefined") return Promise.reject(error);

    const original = error.config as AxiosRequestConfig & { _retry?: boolean };
    const status = error.response?.status;

    if (status === 401 && original && !original._retry) {
      original._retry = true;

      if (!refreshingPromise) {
        refreshingPromise = refreshSession().finally(() => {
          refreshingPromise = null;
        });
      }

      const refreshed = await refreshingPromise;
      if (refreshed) {
        // cookie sudah dirotasi backend; cukup ulangi request asli.
        return adminClient(original);
      }

      // Hanya arahkan ke login bila user memang sedang di area admin.
      // Probe /me pasif (mis. AdminAuthProvider) yang jalan di halaman publik
      // atau di /auth/login TIDAK boleh memicu redirect — kalau tidak, halaman
      // login akan reload terus-menerus (loop) saat belum login.
      if (window.location.pathname.startsWith("/admin")) {
        await logoutSession();
        toast({
          title: "Your session has ended.",
          description: "Please sign in again.",
          variant: "warning",
        });
        // Sama seperti logout: reload penuh agar cache SWR & state admin
        // benar-benar dibuang saat sesi berakhir. Lagi pula berkas ini bukan
        // komponen React, jadi useRouter() memang tidak tersedia di sini.
        // Bawa alamat asal supaya sesudah masuk lagi kembali ke halaman
        // yang sama (halaman login menyaringnya lewat sanitizeInternalPath).
        const asal = window.location.pathname + window.location.search;
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/auth/login?redirect=${encodeURIComponent(asal)}`;
      }
      return Promise.reject(error);
    }

    const data = error.response?.data;
    // `||`, bukan `??`: pesan string kosong juga jatuh ke teks bawaan.
    const msg = data?.error?.message || data?.message || "Server Error";
    // skipErrorToast (lihat publicClient): pemanggil menampilkan galatnya sendiri.
    if (status && status !== 401 && !original?.skipErrorToast) {
      toast({ title: `Error ${status}`, description: msg, variant: "warning" });
    }

    return Promise.reject(error);
  },
);

export default adminClient;

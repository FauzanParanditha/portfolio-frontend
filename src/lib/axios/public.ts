import { toast } from "@/hooks/use-toast";
import axios, { AxiosError, AxiosResponse } from "axios";

// Envelope error backend: { error: { message, code, details }, requestId }.
// `message` di tingkat atas dipertahankan sebagai cadangan untuk respons lama
// atau proxy yang tidak memakai envelope.
type ApiErrorResponse = {
  error?: { message?: string; code?: string; details?: unknown };
  message?: string;
  requestId?: string;
};

declare module "axios" {
  export interface AxiosRequestConfig {
    /**
     * `true` = pemanggil menampilkan galatnya sendiri (pesan di dalam form,
     * atau lewat handleAxiosError), jadi interceptor tidak perlu menambah
     * toast generik. Tanpa ini form login menampilkan DUA pesan untuk satu
     * kegagalan: yang di form, dan toast mentah "Error 401 — invalid credentials".
     */
    skipErrorToast?: boolean;
  }
}

const publicClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL, // SESUAIKAN dengan backend portfolio
  timeout: 20000,
});

publicClient.interceptors.request.use((config) => {
  // tidak perlu token apa-apa
  return config;
});

publicClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    if (typeof window === "undefined") {
      return Promise.reject(error);
    }

    const status = error.response?.status;

    // 429 (rate limit) dan 422 (validasi) ditangani pemanggil dengan pesan
    // yang lebih jelas: form kontak menampilkan kapan bisa mencoba lagi atau
    // field mana yang salah, dan form auth memakai handleAxiosError(). Toast
    // generik di sini hanya akan menumpuk/menimpa pesan itu.
    if (status === 429 || status === 422) {
      return Promise.reject(error);
    }
    if (error.config?.skipErrorToast) {
      return Promise.reject(error);
    }
    const data = error.response?.data;
    // `||`, bukan `??`: pesan string kosong juga jatuh ke teks bawaan.
    const msg =
      data?.error?.message ||
      data?.message ||
      (status === 404
        ? "Data tidak ditemukan"
        : status === 500
          ? "Terjadi kesalahan pada server"
          : "Terjadi kesalahan saat menghubungi server");

    toast({
      title: `Error ${status || ""}`,
      description: msg,
      variant: "warning",
    });

    return Promise.reject(error);
  },
);

export default publicClient;

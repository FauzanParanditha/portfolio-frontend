"use client";

import adminClient from "@/lib/axios/admin";
import publicClient from "@/lib/axios/public";
import axios from "axios";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type Role = "admin";
interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  // tambah field lain kalau backend kirim, misal role, avatar, dll
}

interface AdminAuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  /**
   * `true` = sesi tidak bisa DIPERIKSA (server tidak terjangkau atau galat
   * 5xx) — berbeda dari "tidak punya sesi". Pemakai harus menawarkan coba
   * lagi, bukan mengalihkan ke login: cookie masih ada, jadi halaman login
   * akan memantulkan kembali ke /admin dan pengguna melihat halaman kosong.
   */
  unreachable: boolean;
  /** Ulangi pemeriksaan sesi (dipakai tombol "Try again"). */
  retry: () => void;
  /** `turnstileToken`: token captcha form login; tanpa token bila captcha mati. */
  login: (
    email: string,
    password: string,
    turnstileToken?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(
  undefined,
);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);

  // Restore sesi saat load: cookie HttpOnly `access_token` dikirim otomatis
  // oleh browser (withCredentials). /me sukses → terautentikasi; 401 → tidak.
  const probe = useCallback(() => {
    return (
      adminClient
        // Pemeriksaan pasif di semua halaman (termasuk publik): galatnya
        // ditampilkan pemakai konteks ini, bukan toast dari interceptor.
        .get("/me", { skipErrorToast: true })
        .then((res) => {
          // envelope seragam: { data: { id, name, email, role } }
          setUser(res.data.data);
          setUnreachable(false);
        })
        .catch((err: unknown) => {
          setUser(null);
          // Tanpa response (jaringan/timeout) atau 5xx = TIDAK TAHU, bukan
          // "tidak login". Selain itu (401/403) = memang tanpa sesi.
          const status = axios.isAxiosError(err)
            ? err.response?.status
            : undefined;
          setUnreachable(status === undefined || status >= 500);
        })
        .finally(() => setLoading(false))
    );
  }, []);

  useEffect(() => {
    void probe();
  }, [probe]);

  const retry = useCallback(() => {
    setLoading(true);
    void probe();
  }, [probe]);

  async function login(
    email: string,
    password: string,
    turnstileToken?: string,
  ) {
    setLoading(true);
    try {
      // Backend men-set cookie HttpOnly `access_token` via Set-Cookie.
      // Body memang berisi { data: { token, ... } } tapi SENGAJA diabaikan —
      // token tidak disimpan/dipakai JS. Status auth ditentukan oleh /me.
      await publicClient.post(
        "/auth/login",
        turnstileToken
          ? { email, password, turnstileToken }
          : { email, password },
        // Galat login ditampilkan form itu sendiri (lihat LoginForm).
        { withCredentials: true, skipErrorToast: true },
      );

      // skipErrorToast: kegagalan di sini ditampilkan form login sendiri
      // (lihat loginErrorMessage) — tanpa itu muncul dua pesan sekaligus.
      const me = await adminClient.get("/me", { skipErrorToast: true });
      setUser(me.data.data);
      setUnreachable(false);
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    try {
      // Cookie HttpOnly hanya bisa dihapus server-side; minta backend clear.
      await adminClient.post("/auth/logout");
    } catch {
      // best-effort — tetap bersihkan state & redirect
    } finally {
      // `user` SENGAJA tidak dikosongkan lebih dulu: itu memicu layout admin
      // mengalihkan ke /auth/login?redirect=<halaman terakhir>, berbalapan
      // dengan muat-ulang penuh di bawah — dan pengguna yang baru saja keluar
      // tidak semestinya dikembalikan ke halaman itu saat masuk lagi.
      // Muat-ulang penuh membuang seluruh state, termasuk `user`.
      if (typeof window === "undefined") {
        setUser(null);
      } else {
        // Sengaja reload penuh, bukan router.push: saat logout kita ingin
        // SELURUH state klien ikut hilang (cache SWR berisi data admin, state
        // komponen, dsb). Navigasi client-side akan menyisakannya di memori.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/auth/login";
      }
    }
  }

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        unreachable,
        retry,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }
  return ctx;
}

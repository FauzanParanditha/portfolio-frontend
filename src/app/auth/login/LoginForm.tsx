"use client";

import FormInput from "@/components/FormInput";
import PasswordInput from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useGuestRedirect } from "@/hooks/use-guest-redirects";
import { useTurnstile } from "@/hooks/use-turnstile";
import { handleAxiosError } from "@/lib/handleAxiosError";
import { captchaErrorMessage } from "@/lib/turnstile";
import { loginSchema } from "@/schema/loginSchema";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";

type FieldErrors = { email?: string; password?: string };

/**
 * Pesan untuk kegagalan login yang memang diharapkan terjadi. Ditampilkan DI
 * DALAM form (dekat tombol), bukan hanya sebagai toast yang hilang sendiri.
 * `null` = galat lain, serahkan ke handleAxiosError.
 */
export function loginErrorMessage(err: unknown): string | null {
  // Captcha gagal (di peramban, atau ditolak backend dengan 403/503).
  const captcha = captchaErrorMessage(err);
  if (captcha) return captcha;
  if (!axios.isAxiosError(err)) return null;
  if (!err.response) {
    return "Can't reach the server. Check your connection and try again.";
  }
  if (err.response.status === 401) {
    // login() memanggil dua endpoint: POST /auth/login lalu GET /me. 401 dari
    // /me berarti kredensialnya BENAR tetapi cookie sesi tidak tersimpan
    // (mis. situs dan API beda domain, atau cookie Secure lewat http) —
    // menyebutnya "password salah" akan menyesatkan.
    return /\/me(\?|$)/.test(err.config?.url ?? "")
      ? "Signed in, but the browser did not keep the session. The site and the API must be on the same site and served over HTTPS."
      : "Email or password is incorrect.";
  }
  if (err.response.status === 429) {
    return "Too many attempts. Wait a minute, then try again.";
  }
  return null;
}

export default function LoginForm() {
  // Sudah punya sesi → langsung ke tujuan (`?redirect` atau /admin).
  useGuestRedirect();

  const { login } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  // Captcha tak terlihat (Cloudflare Turnstile); mati bila site key kosong.
  const {
    container: captchaContainer,
    prepare: prepareCaptcha,
    getToken: getCaptchaToken,
  } = useTurnstile("login");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password") && !next[field]) {
          next[field] = issue.message;
        }
      }
      setErrors(next);
      // Fokus ke field pertama yang salah supaya pesannya langsung terbaca.
      (next.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    setErrors({});

    setSubmitting(true);
    try {
      // Berhasil → useGuestRedirect di atas yang memindahkan halaman.
      await login(email, password, await getCaptchaToken());
    } catch (err) {
      const message = loginErrorMessage(err);
      if (message) {
        setFormError(message);
        passwordRef.current?.focus();
      } else {
        handleAxiosError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // noValidate: validasi dan pesannya dikerjakan sendiri di atas, supaya
    // tampil konsisten dan dalam satu bahasa di semua peramban.
    <form
      onSubmit={handleSubmit}
      // Skrip captcha dimuat saat pengunjung mulai mengisi form.
      onFocus={prepareCaptcha}
      noValidate
      className="space-y-5"
    >
      <FormInput
        ref={emailRef}
        name="email"
        label="Email"
        type="email"
        inputMode="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        error={errors.email}
        className="h-11"
      />
      <PasswordInput
        ref={passwordRef}
        name="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        required
        error={errors.password}
        className="h-11"
      />

      {formError ? (
        <p
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {formError}
        </p>
      ) : null}

      {/* Widget captcha: kosong, kecuali Cloudflare meminta interaksi. */}
      <div ref={captchaContainer} />

      <Button type="submit" disabled={submitting} className="h-11 w-full">
        {submitting ? (
          <>
            <Loader2
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            Signing in…
          </>
        ) : (
          "Sign in"
        )}
      </Button>
    </form>
  );
}

"use client";

import FormInput from "@/components/FormInput";
import { Button } from "@/components/ui/button";
import { useTurnstile } from "@/hooks/use-turnstile";
import publicClient from "@/lib/axios/public";
import { handleAxiosError } from "@/lib/handleAxiosError";
import { captchaErrorMessage } from "@/lib/turnstile";
import { loginSchema } from "@/schema/loginSchema";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  // Backend sengaja membalas pesan yang sama untuk email terdaftar maupun tidak
  // (anti user-enumeration), jadi UI juga hanya menampilkan satu konfirmasi.
  const [sent, setSent] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  // Captcha tak terlihat (Cloudflare Turnstile); mati bila site key kosong.
  const {
    container: captchaContainer,
    prepare: prepareCaptcha,
    getToken: getCaptchaToken,
  } = useTurnstile("forgot-password");

  // Form (beserta tombol yang sedang difokus) dilepas saat konfirmasi muncul:
  // tanpa ini fokus jatuh ke <body> dan pembaca layar tidak diberi tahu apa pun.
  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cek = loginSchema.shape.email.safeParse(email);
    if (!cek.success) {
      setError(cek.error.issues[0]?.message);
      emailRef.current?.focus();
      return;
    }
    setError(undefined);

    setLoading(true);
    try {
      // Galat ditampilkan handleAxiosError di bawah; tanpa skipErrorToast
      // interceptor menambah toast kedua untuk kegagalan yang sama.
      const turnstileToken = await getCaptchaToken();
      await publicClient.post(
        "/auth/forgot-password",
        turnstileToken ? { email, turnstileToken } : { email },
        { skipErrorToast: true },
      );
      setSent(true);
    } catch (err) {
      // Captcha gagal: pesan di dekat kolom email, bukan toast mentah.
      const captcha = captchaErrorMessage(err);
      if (captcha) {
        setError(captcha);
        return;
      }
      handleAxiosError(err);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div
        ref={sentRef}
        tabIndex={-1}
        className="space-y-3 text-sm outline-hidden"
      >
        <p className="text-foreground font-medium">Check your inbox</p>
        <p className="text-muted-foreground leading-relaxed">
          If that email belongs to an account, a reset link is on its way. Look
          in your spam folder too.
        </p>
        <p className="text-muted-foreground text-xs">
          The link works once and expires after a short time.
        </p>
      </div>
    );
  }

  return (
    // noValidate: sama seperti form login — pesan sendiri, satu bahasa.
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
        error={error}
        className="h-11"
      />

      {/* Widget captcha: kosong, kecuali Cloudflare meminta interaksi. */}
      <div ref={captchaContainer} />

      <Button type="submit" disabled={loading} className="h-11 w-full">
        {loading ? (
          <>
            <Loader2
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            Sending…
          </>
        ) : (
          "Send reset link"
        )}
      </Button>
    </form>
  );
}

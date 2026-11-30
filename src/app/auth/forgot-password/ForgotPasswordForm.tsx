"use client";

import FormInput from "@/components/FormInput";
import { Button } from "@/components/ui/button";
import publicClient from "@/lib/axios/public";
import { handleAxiosError } from "@/lib/handleAxiosError";
import { Loader2 } from "lucide-react";
import { useState } from "react";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  // Backend sengaja membalas pesan yang sama untuk email terdaftar maupun tidak
  // (anti user-enumeration), jadi UI juga hanya menampilkan satu konfirmasi.
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Galat ditampilkan handleAxiosError di bawah; tanpa skipErrorToast
      // interceptor menambah toast kedua untuk kegagalan yang sama.
      await publicClient.post(
        "/auth/forgot-password",
        { email },
        { skipErrorToast: true },
      );
      setSent(true);
    } catch (err) {
      handleAxiosError(err);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="space-y-3 text-sm">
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
    <form onSubmit={handleSubmit} className="space-y-5">
      <FormInput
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
        className="h-11"
      />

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

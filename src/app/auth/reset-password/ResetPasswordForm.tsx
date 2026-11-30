"use client";

import { AuthLink } from "@/components/auth/AuthShell";
import PasswordInput from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import publicClient from "@/lib/axios/public";
import { handleAxiosError } from "@/lib/handleAxiosError";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

// Harus sama dengan aturan backend (`validate:"min=8,max=72"`); batas 72 berasal
// dari panjang maksimum input bcrypt.
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;

type FieldErrors = { password?: string; confirm?: string };

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  // Tautan ditolak server (kedaluwarsa, sudah dipakai, atau rusak).
  const [linkRejected, setLinkRejected] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
      setErrors({
        password: `Use ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`,
      });
      passwordRef.current?.focus();
      return;
    }

    // Konfirmasi dicek di klien saja — backend tidak menerimanya, gunanya hanya
    // mencegah salah ketik mengunci akun sendiri.
    if (password !== confirm) {
      setErrors({ confirm: "The two passwords don't match." });
      confirmRef.current?.focus();
      return;
    }
    setErrors({});

    setLoading(true);
    try {
      await publicClient.post(
        "/auth/reset-password",
        { token, password },
        { skipErrorToast: true },
      );
      setDone(true);
      toast({
        title: "Password updated",
        description: "Sign in with your new password.",
        variant: "success",
      });
      router.replace("/auth/login");
    } catch (err) {
      // 4xx selain 429 = tautannya sendiri yang ditolak: galat yang memang
      // diharapkan terjadi, jadi ditampilkan di tempat form — dengan jalan
      // keluar — bukan sebagai toast yang hilang sendiri.
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status && status >= 400 && status < 500 && status !== 429) {
        setLinkRejected(true);
      } else {
        handleAxiosError(err);
      }
    } finally {
      setLoading(false);
    }
  };

  if (linkRejected) {
    return (
      <div role="alert" className="space-y-3 text-sm">
        <p className="text-foreground font-medium">This link no longer works</p>
        <p className="text-muted-foreground leading-relaxed">
          Reset links can be used once and expire after a short time. Request a
          new one to set your password.
        </p>
        <p>
          <AuthLink href="/auth/forgot-password">Request a new link</AuthLink>
        </p>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-foreground font-medium">This link is incomplete</p>
        <p className="text-muted-foreground leading-relaxed">
          The reset token is missing from the address. Open the link straight
          from the email, or request a new one.
        </p>
        <p>
          <AuthLink href="/auth/forgot-password">Request a new link</AuthLink>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <PasswordInput
        ref={passwordRef}
        label="New password"
        name="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="new-password"
        required
        hint={`At least ${MIN_PASSWORD} characters.`}
        error={errors.password}
        className="h-11"
      />
      <PasswordInput
        ref={confirmRef}
        label="Repeat new password"
        name="confirm"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        autoComplete="new-password"
        required
        error={errors.confirm}
        className="h-11"
      />

      <Button type="submit" disabled={loading || done} className="h-11 w-full">
        {loading ? (
          <>
            <Loader2
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            Saving…
          </>
        ) : (
          "Save new password"
        )}
      </Button>
    </form>
  );
}

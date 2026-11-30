import { AuthLink, AuthShell } from "@/components/auth/AuthShell";
import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  // Halaman masuk admin tidak perlu muncul di hasil pencarian.
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in"
      description="Manage the projects, experience and messages shown on the site."
      footer={
        <AuthLink href="/auth/forgot-password">Forgot password?</AuthLink>
      }
    >
      {/* Suspense wajib karena LoginForm memakai useSearchParams (baca `?redirect`). */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}

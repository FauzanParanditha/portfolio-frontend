import { AuthLink, AuthShell } from "@/components/auth/AuthShell";
import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset password"
      description="Choose a new password for your account."
      footer={<AuthLink href="/auth/login">Back to sign in</AuthLink>}
    >
      {/* Suspense wajib karena form membaca `?token` lewat useSearchParams. */}
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}

"use client";

import { Sidebar } from "@/components/admin/Sidebar";
import { Topbar } from "@/components/admin/TopBar";
import { BrandMark } from "@/components/BrandMark";
import FullScreenLoader from "@/components/FullScreenLoader";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/context/AdminAuthContext";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, isAuthenticated, unreachable, retry } = useAdminAuth();
  const router = useRouter();
  const role = user?.role;

  useEffect(() => {
    // TUNGGU pengecekan sesi (/me) selesai. Dulu pengalihan terjadi begitu
    // `user` kosong — padahal ia selalu kosong selama /me masih berjalan —
    // sehingga memuat ulang /admin/projects melempar ke login lalu kembali
    // ke /admin: halaman yang sedang dibuka hilang.
    // Server tidak terjangkau BUKAN "tidak login": cookie-nya masih ada, jadi
    // halaman login akan memantulkan kembali ke sini dan yang terlihat hanya
    // halaman hitam kosong. Untuk keadaan itu tampilkan pesan + coba lagi.
    if (loading || isAuthenticated || unreachable) return;

    // Bawa alamat asal, supaya sesudah login kembali ke halaman yang sama
    // (halaman login menyaringnya lewat sanitizeInternalPath).
    const asal = window.location.pathname + window.location.search;
    router.replace(`/auth/login?redirect=${encodeURIComponent(asal)}`);
  }, [loading, isAuthenticated, unreachable, router]);

  if (loading) return <FullScreenLoader />;
  if (unreachable) {
    return (
      <div className="bg-background text-foreground flex min-h-dvh items-center justify-center px-4">
        <div role="alert" className="w-full max-w-sm space-y-4">
          <BrandMark className="size-8" />
          <h1 className="text-xl font-semibold tracking-tight">
            Can&apos;t reach the server
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Your session could not be checked, so the admin area can&apos;t open
            yet. Nothing was changed.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={retry}>Try again</Button>
            <Link
              href="/"
              className="text-muted-foreground hover:text-foreground focus-visible:outline-ring flex min-h-11 items-center rounded-sm text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Back to site
            </Link>
          </div>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) return null; // sedang dialihkan

  return (
    <div className="bg-background text-foreground accent-primary min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Sidebar tetap hanya di layar lebar; di ponsel ia menjadi laci. */}
      <aside className="border-border bg-sidebar text-sidebar-foreground sticky top-0 hidden h-dvh border-r md:block">
        <Sidebar role={role} />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="border-border bg-background/85 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-20 border-b backdrop-blur">
          <Topbar role={role} />
        </header>

        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

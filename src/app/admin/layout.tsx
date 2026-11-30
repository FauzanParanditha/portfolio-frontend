"use client";

import { Sidebar } from "@/components/admin/Sidebar";
import { Topbar } from "@/components/admin/TopBar";
import FullScreenLoader from "@/components/FullScreenLoader";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, isAuthenticated } = useAdminAuth();
  const router = useRouter();
  const role = user?.role;

  useEffect(() => {
    // TUNGGU pengecekan sesi (/me) selesai. Dulu pengalihan terjadi begitu
    // `user` kosong — padahal ia selalu kosong selama /me masih berjalan —
    // sehingga memuat ulang /admin/projects melempar ke login lalu kembali
    // ke /admin: halaman yang sedang dibuka hilang.
    if (loading || isAuthenticated) return;

    // Bawa alamat asal, supaya sesudah login kembali ke halaman yang sama
    // (halaman login menyaringnya lewat sanitizeInternalPath).
    const asal = window.location.pathname + window.location.search;
    router.replace(`/auth/login?redirect=${encodeURIComponent(asal)}`);
  }, [loading, isAuthenticated, router]);

  if (loading) return <FullScreenLoader />;
  if (!isAuthenticated) return null; // sedang dialihkan

  return (
    // [color-scheme:dark]: kontrol bawaan peramban (pemilih tanggal, kotak
    // centang, scrollbar) ikut gelap — tanpa itu ikon kalender tak terlihat.
    <div className="bg-background text-foreground min-h-dvh accent-white [color-scheme:dark] md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Sidebar tetap hanya di layar lebar; di ponsel ia menjadi laci. */}
      <aside className="border-border bg-sidebar text-sidebar-foreground sticky top-0 hidden h-dvh border-r md:block">
        <Sidebar role={role} />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="border-border bg-background sticky top-0 z-20 border-b">
          <Topbar role={role} />
        </header>

        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

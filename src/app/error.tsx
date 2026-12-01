"use client"; // Error boundary wajib komponen klien.

import {
  ErrorDetails,
  ErrorMessage,
  ErrorPage,
  errorLinkClass,
} from "@/components/ErrorScreen";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/errorInfo";
import { RotateCw, TriangleAlert } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Galat di halaman mana pun di bawah root layout (publik, /auth, dan kerangka
 * admin itu sendiri). Halaman di DALAM admin punya `admin/error.tsx`, yang
 * mempertahankan sidebar.
 */
export default function RootError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { digest } = describeError(error);
  // Area kerja (/admin, /auth) tetap memakai tema terang/gelapnya sendiri;
  // halaman publik mendapat tampilan situs.
  const pathname = usePathname();
  const site = !/^\/(admin|auth)(\/|$)/.test(pathname ?? "");

  useEffect(() => {
    console.error(error);
    // Isi halaman (beserta elemen yang sedang difokus) baru saja diganti:
    // pindahkan fokus ke judul supaya pembaca layar membacakan apa yang terjadi.
    titleRef.current?.focus();
  }, [error]);

  return (
    <ErrorPage site={site}>
      <ErrorMessage
        icon={TriangleAlert}
        label="Error"
        title="This page couldn't load"
        description="Something went wrong on our side while opening it. Trying again usually fixes it."
        titleRef={titleRef}
        actions={
          <>
            <Button onClick={() => retry()} className="h-11">
              <RotateCw aria-hidden="true" />
              Try again
            </Button>
            {/* <a> biasa, bukan <Link>: error boundary Next hanya mereset diri
                saat jalur BERUBAH, jadi <Link href="/"> dari beranda yang
                galat tidak berbuat apa-apa. Muat ulang penuh selalu berhasil. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className={errorLinkClass}>
              Back to home
            </a>
          </>
        }
      >
        {/* Pesan galat tidak ditampilkan ke pengunjung; kode rujukan cukup. */}
        <ErrorDetails message={null} digest={digest} />
      </ErrorMessage>
    </ErrorPage>
  );
}

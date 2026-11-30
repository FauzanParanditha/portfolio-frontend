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
import Link from "next/link";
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

  useEffect(() => {
    console.error(error);
    // Isi halaman (beserta elemen yang sedang difokus) baru saja diganti:
    // pindahkan fokus ke judul supaya pembaca layar membacakan apa yang terjadi.
    titleRef.current?.focus();
  }, [error]);

  return (
    <ErrorPage>
      <ErrorMessage
        icon={TriangleAlert}
        label="Error"
        title="This page couldn't load"
        description="Something went wrong on our side while opening it. Trying again usually fixes it."
        titleRef={titleRef}
        actions={
          <>
            <Button onClick={() => retry()}>
              <RotateCw aria-hidden="true" />
              Try again
            </Button>
            <Link href="/" className={errorLinkClass}>
              Back to home
            </Link>
          </>
        }
      >
        {/* Pesan galat tidak ditampilkan ke pengunjung; kode rujukan cukup. */}
        <ErrorDetails message={null} digest={digest} />
      </ErrorMessage>
    </ErrorPage>
  );
}

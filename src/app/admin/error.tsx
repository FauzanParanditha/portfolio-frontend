"use client"; // Error boundary wajib komponen klien.

import {
  ErrorDetails,
  ErrorMessage,
  errorLinkClass,
} from "@/components/ErrorScreen";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/errorInfo";
import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";

/**
 * Galat di sebuah halaman admin. Dirender DI DALAM kerangka admin: sidebar dan
 * bilah atas tetap ada, jadi satu halaman yang rusak tidak mengunci seluruh
 * area admin (dulu: layar bawaan Next menggantikan semuanya).
 */
export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const info = describeError(error);

  useEffect(() => {
    console.error(error);
    titleRef.current?.focus();
  }, [error]);

  return (
    <div className="flex justify-center py-10 md:py-16">
      <ErrorMessage
        icon={TriangleAlert}
        label="Error"
        title="This page ran into a problem"
        description="The rest of the admin area still works, and nothing you saved earlier was changed. Try again, or open another section from the menu."
        titleRef={titleRef}
        actions={
          <>
            <Button onClick={() => retry()} className="h-11">
              <RotateCw aria-hidden="true" />
              Try again
            </Button>
            {/* <a> biasa, bukan <Link>: error boundary Next hanya mereset diri
                saat jalur BERUBAH, jadi <Link href="/admin"> dari dashboard
                yang galat tidak berbuat apa-apa. */}
            <a href="/admin" className={errorLinkClass}>
              Go to dashboard
            </a>
          </>
        }
      >
        {/* Yang melihat ini pemilik situs sendiri: pesan galatnya membantu
            melaporkan atau memperbaiki masalah. */}
        <ErrorDetails {...info} />
      </ErrorMessage>
    </div>
  );
}

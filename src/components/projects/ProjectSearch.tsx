"use client";

import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Kotak pencarian proyek. Satu-satunya bagian `/projects` yang butuh klien.
 *
 * Kata kuncinya disimpan di URL (`?q=...`), bukan di state React. Konsekuensinya
 * hasil pencarian bisa di-bookmark dan dibagikan, tombol Back berfungsi, dan
 * pengambilan datanya tetap di server.
 *
 * Nilai ketikan ditahan di state lokal lalu di-debounce 350 ms sebelum menulis
 * ke URL — tanpa itu setiap ketikan memicu navigasi dan permintaan server.
 *
 * `router.replace`, bukan `push`: mengetik tidak seharusnya menumpuk satu entri
 * riwayat per karakter.
 */
export function ProjectSearch({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(initialQuery);

  useEffect(() => {
    // Sudah sinkron dengan URL — tidak perlu navigasi.
    if (value === initialQuery) return;

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (value.trim()) {
        next.set("q", value.trim());
      } else {
        next.delete("q");
      }
      // Kata kunci berubah → kembali ke halaman 1, kalau tidak pengguna bisa
      // mendarat di halaman kosong di luar jangkauan hasil baru.
      next.delete("page");

      const qs = next.toString();
      router.replace(qs ? `/projects?${qs}` : "/projects", { scroll: false });
    }, 350);

    return () => clearTimeout(timer);
  }, [value, initialQuery, router, searchParams]);

  return (
    <div className="relative w-full max-w-xl">
      <Search
        className="text-muted-foreground absolute top-1/2 left-5 h-4 w-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <label htmlFor="cari-proyek" className="sr-only">
        Search projects
      </label>
      <Input
        id="cari-proyek"
        type="search"
        placeholder="Search projects"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="bg-paper border-ink/15 focus-visible:border-clay focus-visible:ring-clay placeholder:text-stone h-14 rounded-full pr-12 pl-12 text-lg shadow-none focus-visible:ring-1 focus-visible:ring-offset-0 md:text-lg"
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="text-muted-foreground hover:text-foreground focus-visible:outline-clay absolute top-1/2 right-1.5 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full transition-colors focus-visible:outline-2"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

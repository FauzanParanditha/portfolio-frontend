import { Loader2 } from "lucide-react";

/**
 * Penanda memuat untuk ISI halaman admin. Berbeda dari FullScreenLoader, ia
 * tidak menutupi layar: sidebar dan bilah atas tetap terlihat dan bisa dipakai
 * selama data halaman masih diambil.
 */
export function PageLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div
      role="status"
      className="text-muted-foreground flex min-h-48 items-center justify-center gap-2 text-sm"
    >
      <Loader2
        aria-hidden="true"
        className="size-4 animate-spin motion-reduce:animate-none"
      />
      {/* Teks sungguhan (bukan aria-label): status kosong sering tidak
          dibacakan pembaca layar. */}
      <span>{label}…</span>
    </div>
  );
}

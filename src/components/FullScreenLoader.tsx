"use client";

import { LoaderIcon } from "lucide-react";

export default function FullScreenLoader() {
  return (
    <div
      role="status"
      className="bg-background/80 fixed inset-0 z-999 flex items-center justify-center"
    >
      {/* Teks sungguhan: status kosong ber-aria-label sering tidak dibacakan. */}
      <span className="sr-only">Loading</span>
      <LoaderIcon
        aria-hidden="true"
        className="text-foreground h-8 w-8 animate-spin motion-reduce:animate-none"
        strokeWidth={2}
      />
    </div>
  );
}

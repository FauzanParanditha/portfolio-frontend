"use client";

import { Pause, Play } from "lucide-react";
import { useState } from "react";

/**
 * Tombol jeda pita berjalan (WCAG 2.2.2): gerak yang berjalan sendiri lebih
 * dari 5 detik harus bisa dihentikan, juga dengan keyboard. Menulis
 * `data-paused` ke `.marquee` terdekat; CSS yang menahan animasinya.
 * Tidak tampil bila gerak dikurangi (pita sudah diam).
 */
export function MarqueePause() {
  const [paused, setPaused] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={paused}
      aria-label={paused ? "Play technology ticker" : "Pause technology ticker"}
      onClick={(e) => {
        const next = !paused;
        setPaused(next);
        e.currentTarget
          .closest(".marquee")
          ?.toggleAttribute("data-paused", next);
      }}
      className="bg-ink text-cream hover:bg-ember hover:text-ink focus-visible:outline-ember absolute top-1/2 right-[calc(6vw+0.75rem)] z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:hidden"
    >
      {paused ? (
        <Play aria-hidden="true" className="size-4 translate-x-px" />
      ) : (
        <Pause aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}

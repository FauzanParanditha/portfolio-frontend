"use client";

import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

/**
 * Bilah kemajuan "How I build" yang menempel di bawah navigasi (lg+): langkah
 * aktif + empat ruas. Langkah aktif = blok yang sedang melintasi garis tengah
 * layar (IntersectionObserver), jadi tidak ada pendengar guliran.
 *
 * Hiasan dan navigasi singkat: tiap ruas adalah tautan ke bloknya. Isi
 * langkahnya sendiri ada di blok-blok di bawahnya.
 */
export function ProcessProgress({ labels }: { labels: string[] }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const blocks = document.querySelectorAll<HTMLElement>(
      "[data-process-step]",
    );
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting)
            setActive(Number(e.target.getAttribute("data-process-step")));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    blocks.forEach((b) => io.observe(b));
    return () => io.disconnect();
  }, []);

  return (
    <nav
      aria-label="Process steps"
      className="sticky top-[5.25rem] z-30 mt-14 hidden lg:block"
    >
      <div className="bg-ink/80 border-cream/10 flex items-center gap-6 rounded-full border px-6 py-3 backdrop-blur-md">
        <p
          aria-hidden="true"
          data-testid="process-counter"
          className="text-cream shrink-0 font-mono text-[13px] tabular-nums"
        >
          {String(active + 1).padStart(2, "0")} —{" "}
          {String(labels.length).padStart(2, "0")}
        </p>
        <ol className="grid flex-1 grid-cols-4 gap-2">
          {labels.map((label, i) => (
            <li key={label}>
              <a
                href={`#process-step-${i}`}
                aria-current={i === active ? "step" : undefined}
                className={cn(
                  "focus-visible:outline-ember flex min-h-11 flex-col justify-center gap-1.5 rounded-lg transition-colors duration-300 focus-visible:outline-2",
                  i === active
                    ? "text-cream"
                    : "text-cream/40 hover:text-cream/75",
                )}
              >
                <span
                  aria-hidden="true"
                  className="bg-cream/15 block h-px w-full overflow-hidden"
                >
                  <span
                    className="bg-ember block h-full origin-left transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style={{ transform: `scaleX(${i <= active ? 1 : 0})` }}
                  />
                </span>
                <span className="text-[13px] font-medium">{label}</span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

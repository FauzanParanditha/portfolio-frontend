"use client";

import { cn } from "@/lib/utils";
import {
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { useHydrated } from "@/hooks/use-hydrated";
import { type ReactNode, useRef } from "react";

/**
 * Bingkai gambar yang membesar saat masuk layar dan meredup saat keluar.
 *
 * Gerak terikat posisi gulir (bukan diputar sekali): skala 0,82 → 1 selama
 * bingkai memasuki layar, lalu meredup ke 0,2 dan menggelap saat keluar di
 * atas. Hanya MEDIA yang bergerak — judul dan teks kartu di luar bingkai ini
 * tetap diam dan terbaca penuh.
 *
 * Sebelum terhidrasi (HTML dari server, atau tanpa JavaScript) dan bila
 * pengguna meminta gerak dikurangi, bingkai tampil di keadaan akhirnya:
 * skala 1, terang penuh.
 */
export function ScaleFadeMedia({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // Gerak baru dipasang setelah hidrasi: tanpa ini HTML server menulis skala
  // 0,82 dan gambar tampak mengecil bagi yang belum menjalankan JS.
  const hydrated = useHydrated();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const scale = useTransform(scrollYProgress, [0, 0.35, 1], [0.82, 1, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.72, 1], [1, 1, 0.2]);
  const shade = useTransform(scrollYProgress, [0.6, 1], [0, 0.55]);

  const animate = hydrated && !reduce;

  return (
    <LazyMotion features={domAnimation} strict>
      <m.div
        ref={ref}
        style={animate ? { scale, opacity } : undefined}
        className={cn(
          "relative overflow-hidden will-change-transform",
          className,
        )}
      >
        {children}
        {animate ? (
          <m.div
            aria-hidden="true"
            style={{ opacity: shade }}
            className="bg-ink pointer-events-none absolute inset-0"
          />
        ) : null}
      </m.div>
    </LazyMotion>
  );
}

"use client";

import {
  type CSSProperties,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

/**
 * Langkah aktif untuk panel menempel (`position: sticky`) di dalam kontainer
 * yang lebih tinggi dari layar — tanpa membajak guliran.
 *
 * Kontainer setinggi `100svh + (count - 1) × step`. Di dalamnya ada satu
 * PENANDA tak terlihat per langkah; tiap penanda menempati rentang guliran
 * miliknya, diukur dari garis tengah layar. IntersectionObserver dengan
 * `rootMargin: -50% 0 -50% 0` (garis tengah) memberi tahu penanda mana yang
 * sedang dilintasi — itulah langkah aktif. Halaman tetap digulir biasa; hook
 * ini hanya membaca posisinya.
 *
 * @param step  jarak guliran per langkah, dalam satuan CSS (mis. "30svh").
 */
export function useStickyStep(count: number, step: string) {
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const markers = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const i = Number((entry.target as HTMLElement).dataset.step);
          if (Number.isFinite(i)) setActive(i);
        }
      },
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
    );
    for (const el of markers.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, [count]);

  /**
   * Gulir (seketika) ke posisi langkah `i`: puncak kontainer + i × jarak
   * langkah. Jaraknya diukur dari tinggi kontainer yang sudah dirender, jadi
   * satuan CSS-nya tidak perlu dihitung ulang di JavaScript.
   */
  const scrollToStep = useCallback(
    (i: number) => {
      const box = containerRef.current;
      if (!box) return;
      const top = box.getBoundingClientRect().top + window.scrollY;
      const stepPx =
        count > 1 ? (box.offsetHeight - window.innerHeight) / (count - 1) : 0;
      window.scrollTo({
        top: top + i * Math.max(0, stepPx),
        behavior: "instant",
      });
    },
    [count],
  );

  /** Gaya kontainer dan penanda; dipasang oleh komponen pemakai. */
  const containerStyle: CSSProperties = {
    height: `calc(100svh + ${Math.max(0, count - 1)} * ${step})`,
  };
  const markerProps = (i: number) => {
    const last = i === count - 1;
    const top = i === 0 ? "0px" : `calc(50svh + ${i - 0.5} * ${step})`;
    const height =
      count === 1
        ? "100svh"
        : i === 0
          ? `calc(50svh + 0.5 * ${step})`
          : last
            ? `calc(50svh + 0.5 * ${step})`
            : step;
    return {
      "data-step": i,
      "aria-hidden": true,
      ref: (el: HTMLElement | null) => {
        markers.current[i] = el;
      },
      style: {
        position: "absolute",
        left: 0,
        width: 1,
        top,
        height,
        pointerEvents: "none",
      } as CSSProperties,
    };
  };

  return {
    active,
    setActive,
    containerRef,
    containerStyle,
    markerProps,
    scrollToStep,
  };
}

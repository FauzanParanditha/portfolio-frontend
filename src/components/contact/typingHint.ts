"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Contoh pertanyaan yang "diketik" di kolom kartu asisten, supaya pengunjung
 * sadar kolom itu bisa diisi. Hanya pertanyaan — bukan klaim — dan semuanya
 * topik yang dijawab asisten (proyek, keahlian, kerja sama).
 */
export const TYPING_HINTS = [
  "What projects have you built?",
  "What's your experience with Go?",
  "Are you open to new projects?",
  "How do you design an API?",
] as const;

/** Jeda tiap langkah (ms). */
export const TYPING_TIMING = {
  start: 600,
  type: 55,
  /** Spasi sedikit lebih lama: terasa seperti orang mengetik. */
  space: 110,
  hold: 1800,
  erase: 28,
  gap: 450,
} as const;

export type TypingPhase = "typing" | "holding" | "erasing";

export interface TypingState {
  /** Indeks contoh yang sedang tampil. */
  index: number;
  /** Jumlah huruf yang sudah tampil. */
  length: number;
  phase: TypingPhase;
}

export const TYPING_START: TypingState = {
  index: 0,
  length: 0,
  phase: "typing",
};

/**
 * Satu langkah animasi: keadaan berikutnya dan berapa lama menunggu sebelum
 * menampilkannya. Murni, supaya urutannya bisa diuji tanpa timer.
 */
export function nextTypingStep(
  state: TypingState,
  hints: readonly string[],
): { state: TypingState; delay: number } {
  const text = hints[state.index] ?? "";

  if (state.phase === "typing") {
    if (state.length < text.length) {
      const length = state.length + 1;
      const delay =
        text[length - 1] === " " ? TYPING_TIMING.space : TYPING_TIMING.type;
      return { state: { ...state, length }, delay };
    }
    return {
      state: { ...state, phase: "holding" },
      delay: TYPING_TIMING.hold,
    };
  }

  if (state.phase === "holding") {
    return {
      state: { ...state, phase: "erasing", length: state.length - 1 },
      delay: TYPING_TIMING.erase,
    };
  }

  if (state.length > 0) {
    return {
      state: { ...state, length: state.length - 1 },
      delay: TYPING_TIMING.erase,
    };
  }
  return {
    state: {
      index: (state.index + 1) % hints.length,
      length: 0,
      phase: "typing",
    },
    delay: TYPING_TIMING.gap,
  };
}

/**
 * Teks contoh yang sedang "diketik". Selama `active` palsu, animasi berhenti;
 * saat aktif kembali, contoh yang sama diketik ulang dari huruf pertama.
 */
export function useTypingHint(
  active: boolean,
  hints: readonly string[] = TYPING_HINTS,
): string {
  const [state, setState] = useState<TypingState>(TYPING_START);
  // Contoh terakhir yang tampil, supaya jeda tidak selalu kembali ke contoh
  // pertama. Hanya ditulis dari dalam timer.
  const indexRef = useRef(0);

  useEffect(() => {
    if (!active || hints.length === 0) return;

    let current: TypingState = {
      index: indexRef.current % hints.length,
      length: 0,
      phase: "typing",
    };
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const step = nextTypingStep(current, hints);
      timer = setTimeout(() => {
        current = step.state;
        indexRef.current = current.index;
        setState(current);
        tick();
      }, step.delay);
    };
    timer = setTimeout(tick, TYPING_TIMING.start);

    return () => {
      clearTimeout(timer);
      // Kosongkan, supaya saat aktif lagi tidak tampil sisa kalimat lama.
      setState({ index: indexRef.current, length: 0, phase: "typing" });
    };
  }, [active, hints]);

  return (hints[state.index] ?? "").slice(0, state.length);
}

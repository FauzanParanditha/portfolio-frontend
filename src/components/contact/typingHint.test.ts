import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TYPING_HINTS,
  TYPING_START,
  TYPING_TIMING,
  nextTypingStep,
  useTypingHint,
  type TypingState,
} from "@/components/contact/typingHint";

const HINTS = ["Hi there", "Yo"];

function teks(state: TypingState, hints = HINTS) {
  return hints[state.index].slice(0, state.length);
}

describe("nextTypingStep", () => {
  it("mengetik huruf demi huruf; spasi diberi jeda lebih lama", () => {
    let state = TYPING_START;
    const jejak: Array<[string, number]> = [];
    for (let i = 0; i < 3; i++) {
      const step = nextTypingStep(state, HINTS);
      state = step.state;
      jejak.push([teks(state), step.delay]);
    }
    expect(jejak).toEqual([
      ["H", TYPING_TIMING.type],
      ["Hi", TYPING_TIMING.type],
      ["Hi ", TYPING_TIMING.space],
    ]);
  });

  it("satu putaran penuh: ketik → tahan → hapus → jeda → contoh berikutnya", () => {
    let state = TYPING_START;
    const teksDilihat: string[] = [];
    const jeda: number[] = [];
    while (state.index === 0 || state.length === 0) {
      const step = nextTypingStep(state, HINTS);
      state = step.state;
      teksDilihat.push(teks(state));
      jeda.push(step.delay);
      if (state.index === 1) break;
    }
    expect(teksDilihat.at(-1)).toBe("");
    expect(state).toEqual({ index: 1, length: 0, phase: "typing" });
    expect(teksDilihat).toContain("Hi there");
    expect(jeda).toContain(TYPING_TIMING.hold);
    expect(jeda.at(-1)).toBe(TYPING_TIMING.gap);
  });

  it("setelah contoh terakhir kembali ke contoh pertama", () => {
    const step = nextTypingStep(
      { index: 1, length: 0, phase: "erasing" },
      HINTS,
    );
    expect(step.state).toEqual({ index: 0, length: 0, phase: "typing" });
  });

  it("contoh bawaan berupa pertanyaan pendek yang muat di kolom", () => {
    for (const hint of TYPING_HINTS) {
      expect(hint.endsWith("?")).toBe(true);
      expect(hint.length).toBeLessThanOrEqual(32);
    }
  });
});

describe("useTypingHint", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("tidak aktif: tidak ada teks dan tidak ada timer", () => {
    const { result } = renderHook(() => useTypingHint(false, HINTS));
    expect(result.current).toBe("");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aktif: mulai setelah jeda awal lalu mengetik", () => {
    const { result } = renderHook(() => useTypingHint(true, HINTS));
    expect(result.current).toBe("");

    // Jeda awal, lalu jeda huruf pertama.
    act(() => vi.advanceTimersByTime(TYPING_TIMING.start));
    expect(result.current).toBe("");
    act(() => vi.advanceTimersByTime(TYPING_TIMING.type));
    expect(result.current).toBe("H");
    act(() => vi.advanceTimersByTime(TYPING_TIMING.type));
    expect(result.current).toBe("Hi");
  });

  it("dinonaktifkan di tengah kalimat: teks dikosongkan dan timer dihentikan", () => {
    const { result, rerender } = renderHook(
      ({ active }) => useTypingHint(active, HINTS),
      { initialProps: { active: true } },
    );
    act(() =>
      vi.advanceTimersByTime(TYPING_TIMING.start + 2 * TYPING_TIMING.type),
    );
    expect(result.current).toBe("Hi");

    rerender({ active: false });
    expect(result.current).toBe("");
    expect(vi.getTimerCount()).toBe(0);
  });
});

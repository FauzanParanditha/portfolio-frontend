"use client";

import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export interface FinderOption {
  value: string;
  label: string;
}

/** Tinggi maksimum daftar (px) — dipakai juga untuk memutuskan buka ke atas. */
const LIST_MAX = 288;
const GAP = 8;
/** Jeda reset ketik-cari (ms). */
const TYPEAHEAD_MS = 600;

/**
 * Dropdown kustom gaya Ember untuk kalimat pencari (penunjuk presisi).
 *
 * Pola ARIA "select-only combobox": fokus tetap di tombol pemicu
 * (`role="combobox"`), opsi aktif ditunjuk lewat `aria-activedescendant`.
 * Keyboard: ↓/↑/Enter/Spasi membuka; ↓/↑/Home/End/PageUp/PageDown berpindah;
 * Enter/Spasi memilih; Esc/Tab menutup; huruf = lompat ke opsi berawalan itu.
 *
 * Kartu hero memotong isinya (`overflow-hidden`), jadi daftar dirender lewat
 * portal ke dalam `.site` (supaya huruf situs ikut) dengan posisi `fixed`
 * yang mengikuti pemicu, dan dibuka ke atas bila ruang di bawah kurang.
 */
export function FinderSelect({
  id,
  label,
  value,
  options,
  children,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: FinderOption[];
  /** Isi pemicu (kata berpil yang terlihat). */
  children: ReactNode;
  onChange: (value: string) => void;
}) {
  const listId = `${id}-list`;
  const optId = (i: number) => `${id}-opt-${i}`;
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const [place, setPlace] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    minWidth: number;
    up: boolean;
  } | null>(null);

  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const close = useCallback(() => setOpen(false), []);

  const openAt = (index: number) => {
    setActive(index);
    setOpen(true);
  };

  const commit = (index: number) => {
    const o = options[index];
    if (o && o.value !== value) onChange(o.value);
    setOpen(false);
  };

  // Posisi daftar mengikuti pemicu (gulir/ubah ukuran), buka ke atas bila
  // ruang di bawah kurang dari tinggi daftar.
  const measure = useCallback(() => {
    const el = trigger.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - GAP;
    const up = below < Math.min(LIST_MAX, options.length * 44) && r.top > below;
    const left = Math.min(
      Math.max(8, r.left),
      Math.max(8, window.innerWidth - 8 - Math.max(220, r.width)),
    );
    setPlace(
      up
        ? {
            left,
            bottom: window.innerHeight - r.top + GAP,
            minWidth: r.width,
            up,
          }
        : { left, top: r.bottom + GAP, minWidth: r.width, up },
    );
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    let frame = 0;
    const onMove = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", onMove, { passive: true, capture: true });
    window.addEventListener("resize", onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("resize", onMove);
    };
  }, [open, measure]);

  // Klik di luar pemicu dan daftar menutup.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (trigger.current?.contains(t) || list.current?.contains(t)) return;
      close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  // Opsi aktif selalu terlihat di dalam daftar yang bergulir.
  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(optId(active));
    el?.scrollIntoView?.({ block: "nearest" });
    // optId bergantung pada id yang stabil.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  const typeahead = (ch: string) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at > TYPEAHEAD_MS ? ch : t.text + ch;
    t.at = now;
    const q = t.text.toLowerCase();
    const from = open ? active : selectedIndex;
    // Satu huruf berulang: lompat ke opsi BERIKUTNYA berawalan huruf itu.
    // Beberapa huruf (mis. "re"): perhalus dari opsi yang sedang aktif.
    const start = t.text.length > 1 ? from : from + 1;
    for (let k = 0; k < options.length; k++) {
      const j = (start + k) % options.length;
      if (options[j].label.toLowerCase().startsWith(q)) return j;
    }
    return -1;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openAt(selectedIndex);
        return;
      }
      if (e.key.length === 1 && /\S/.test(e.key)) {
        const j = typeahead(e.key);
        if (j >= 0) openAt(j);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (e.altKey) commit(active);
        else setActive((i) => Math.max(0, i - 1));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(last);
        break;
      case "PageDown":
        e.preventDefault();
        setActive((i) => Math.min(last, i + 6));
        break;
      case "PageUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 6));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        commit(active);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close();
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const j = typeahead(e.key);
          if (j >= 0) setActive(j);
        }
    }
  };

  const host =
    typeof document !== "undefined"
      ? (document.querySelector<HTMLElement>(".site") ?? document.body)
      : null;

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optId(active) : undefined}
        // Nilai sekarang untuk test dan alat bantu yang membaca atribut.
        data-value={value}
        onClick={() => (open ? close() : openAt(selectedIndex))}
        onKeyDown={onKeyDown}
        className="focus-visible:outline-ember inline-flex min-h-11 cursor-pointer items-center rounded-full align-baseline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {children}
      </button>
      {open && place && host
        ? createPortal(
            <ul
              ref={list}
              id={listId}
              role="listbox"
              aria-label={label}
              tabIndex={-1}
              style={{
                position: "fixed",
                left: place.left,
                top: place.top,
                bottom: place.bottom,
                minWidth: Math.max(220, place.minWidth),
                maxHeight: LIST_MAX,
              }}
              className={cn(
                "finder-list border-cream/10 text-cream z-[60] overflow-y-auto overscroll-contain rounded-2xl border bg-[#1d0f08]/95 p-1.5 font-[family-name:var(--font-display)] text-[15px] shadow-[0_30px_70px_-25px_rgba(255,90,31,0.55),0_12px_30px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl",
                place.up ? "origin-bottom" : "origin-top",
              )}
            >
              {options.map((o, i) => {
                const selected = o.value === value;
                return (
                  <li
                    key={o.value || "any"}
                    id={optId(i)}
                    role="option"
                    aria-selected={selected}
                    onPointerMove={() => setActive(i)}
                    // pointerdown + preventDefault: fokus tetap di pemicu.
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => commit(i)}
                    className={cn(
                      "flex min-h-10 cursor-pointer items-center justify-between gap-6 rounded-xl px-3 py-2 transition-colors duration-150",
                      i === active
                        ? "bg-ember text-ink"
                        : selected
                          ? "text-ember-hot"
                          : "text-cream/85",
                    )}
                  >
                    <span className="truncate">{o.label}</span>
                    {selected ? (
                      <Check aria-hidden="true" className="size-4 shrink-0" />
                    ) : null}
                  </li>
                );
              })}
            </ul>,
            host,
          )
        : null}
    </>
  );
}

/** Kata berpil yang terlihat di dalam pemicu. */
export function SlotWord({ children }: { children: ReactNode }) {
  return (
    <span className="text-ember-hot decoration-ember/60 inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-0.5 underline decoration-2 underline-offset-[0.2em] transition-colors hover:bg-white/[0.1]">
      {children}
      <ChevronDown
        aria-hidden="true"
        className="size-[0.7em] shrink-0 opacity-80"
      />
    </span>
  );
}

"use client";

import { useTypingHint } from "@/components/contact/typingHint";
import { ASSISTANT } from "@/content/profile";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

export const ASSISTANT_QUESTION_MAX_LENGTH = 500;

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach";

type Notice = "copied" | "opened" | null;

interface AssistantCardProps {
  name?: string;
  /** `null` = status tidak terbaca: titik status tidak ditampilkan. */
  online?: boolean | null;
}

/**
 * Kartu "Ask my assistant": mengantar pengunjung ke halaman asisten AI
 * (paranditha.ai.id) di tab baru.
 *
 * Halaman itu tidak bisa disematkan dan tidak menerima pertanyaan lewat URL,
 * jadi pertanyaan yang diketik disalin ke clipboard sebelum tab dibuka;
 * pengunjung tinggal menempelkannya di sana. Tautan di bawah form tetap
 * berfungsi tanpa JavaScript.
 *
 * Selama kolom kosong, tidak difokus, dan terlihat di layar, contoh
 * pertanyaan "diketik" di dalamnya (typingHint.ts) supaya pengunjung sadar
 * kolom itu bisa diisi. Lapisan itu `aria-hidden`; pembaca layar tetap
 * mendapat label dan placeholder statis. Tanpa animasi bila pengguna meminta
 * gerak dikurangi.
 *
 * `site-fixed`: warnanya sama di kedua tema situs.
 */
export function AssistantCard({
  name = ASSISTANT.name,
  online = null,
}: AssistantCardProps) {
  const inputId = useId();
  const noticeId = useId();
  const [question, setQuestion] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  // Animasi hanya berjalan saat kolomnya terlihat: hemat CPU, dan ketikan
  // mulai tepat ketika pengunjung sampai di kartu ini.
  useEffect(() => {
    const field = fieldRef.current;
    if (!field || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.6 },
    );
    observer.observe(field);
    return () => observer.disconnect();
  }, []);

  const hinting = !reducedMotion && inView && !focused && question === "";
  const hint = useTypingHint(hinting);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = question.trim();

    // Clipboard ditulis SEBELUM tab baru dibuka: setelah tab terbuka,
    // dokumen ini kehilangan fokus dan penulisan clipboard ditolak browser.
    const copy =
      text && navigator.clipboard
        ? navigator.clipboard.writeText(text).then(
            () => true,
            () => false,
          )
        : Promise.resolve(false);
    window.open(ASSISTANT.url, "_blank", "noopener,noreferrer");

    void copy.then((copied) => setNotice(copied ? "copied" : "opened"));
  };

  return (
    <div className="site-fixed bg-clay relative isolate overflow-hidden rounded-[2rem] p-6 text-white shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] sm:p-10">
      {/* Cahaya bara di pojok kanan atas; hanya hiasan. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_100%_0%,rgba(255,125,58,0.55),transparent_70%),radial-gradient(60%_50%_at_0%_100%,rgba(22,12,7,0.45),transparent_70%)]"
      />

      <p className="flex items-center gap-2 font-mono text-[12px] tracking-[0.14em] text-white/80">
        {ASSISTANT.host}
        {online !== null && (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${online ? "bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.25)]" : "bg-white/40"}`}
            />
            <span className="sr-only">
              {online ? `${name} is available` : `${name} is offline`}
            </span>
          </span>
        )}
      </p>

      <h3 className="mt-5 text-[clamp(2rem,4vw,3rem)] leading-[0.95] font-semibold tracking-[-0.04em]">
        Ask my assistant
      </h3>
      <p className="mt-4 max-w-md text-base leading-relaxed text-white/85 md:text-lg">
        {name} answers questions about my projects, skills, and working
        together.
      </p>

      <form onSubmit={onSubmit} className="mt-8">
        <label htmlFor={inputId} className="sr-only">
          Your question for {name}
        </label>
        <div className="bg-paper text-ink flex items-center gap-2 rounded-full p-1.5 pl-5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)]">
          <div ref={fieldRef} className="relative min-w-0 flex-1">
            <input
              id={inputId}
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              maxLength={ASSISTANT_QUESTION_MAX_LENGTH}
              placeholder={`Ask ${name} anything…`}
              autoComplete="off"
              aria-describedby={noticeId}
              className={`min-h-11 w-full bg-transparent text-base outline-none ${hinting ? "placeholder:text-transparent" : "placeholder:text-stone"}`}
            />
            {hinting && (
              <span
                aria-hidden="true"
                data-typing-hint=""
                className="text-stone pointer-events-none absolute inset-0 flex items-center overflow-hidden text-base whitespace-nowrap"
              >
                {hint}
                <span className="caret-blink bg-ember ml-0.5 inline-block h-5 w-0.5 shrink-0" />
              </span>
            )}
          </div>
          <button
            type="submit"
            aria-label={`Ask ${name} on ${ASSISTANT.host} (opens in a new tab)`}
            className="bg-ink text-cream hover:bg-ink-2 focus-visible:outline-ember flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowUp aria-hidden="true" className="size-5" />
          </button>
        </div>
      </form>

      <p
        id={noticeId}
        role="status"
        className="mt-3 min-h-5 text-sm text-white/85"
      >
        {notice === "copied" &&
          `Question copied — paste it into the chat on ${ASSISTANT.host}.`}
        {notice === "opened" && `${ASSISTANT.host} opened in a new tab.`}
      </p>

      <a
        href={ASSISTANT.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-white underline-offset-4 hover:underline ${focusRing}`}
      >
        Open {ASSISTANT.host}
        <ArrowUpRight aria-hidden="true" className="size-4" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  );
}

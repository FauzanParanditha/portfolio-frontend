"use client";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";
import { ArrowRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";

export interface ConsoleProject {
  slug: string;
  title: string;
  category?: string;
  timeline?: string;
  role?: string;
  tags: string[];
}

/** Lama satu proyek disorot sebelum berpindah (ms). */
export const CYCLE_MS = 3600;

/**
 * Kartu hero: jendela respons `GET /api/v1/projects?featured=true` — endpoint
 * sungguhan backend situs ini, dan isinya memang hasil permintaan itu (diambil
 * di server saat halaman dirender).
 *
 * Kiri: daftar proyek unggulan; yang sedang disorot diberi garis bara dan
 * garis kemajuan tipis. Kanan: proyek itu sebagai JSON berwarna sintaks.
 *
 * Gerak:
 *   - Sorotan berpindah sendiri tiap `CYCLE_MS`. Pewaktunya adalah animasi CSS
 *     garis kemajuan (`animationend` memajukan sorotan), jadi jeda, kursor
 *     yang singgah, dan tab yang tersembunyi menahan garis dan pergantian
 *     bersama-sama, tanpa pewaktu JavaScript yang bisa melenceng.
 *   - Berhenti saat kartu di luar layar dan saat kursor singgah di daftar
 *     (baris yang disinggahi langsung ditampilkan).
 *   - Bila pengguna meminta gerak dikurangi, kartu mulai dalam keadaan diam;
 *     tombol putar tetap ada bagi yang ingin menjalankannya.
 *
 * Semua isi JSON dirender sekaligus dan ditumpuk di sel grid yang sama —
 * hanya yang aktif terlihat. Tinggi kartu = isi terpanjang, jadi pergantian
 * tidak pernah menggeser tata letak di bawahnya.
 */
export function ApiConsole({ projects }: { projects: ConsoleProject[] }) {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  // `null` = pengguna belum memilih: ikuti preferensi gerak.
  const [choice, setChoice] = useState<boolean | null>(null);
  const [hovering, setHovering] = useState(false);
  const [visible, setVisible] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  const cycles = projects.length > 1;
  const playing = cycles && (choice ?? !reduced);
  const running = playing && visible && !hovering;

  // Tahan saat kartu tidak terlihat (digulir lewat atau tab disembunyikan).
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let onScreen = true;
    const sync = () => setVisible(onScreen && !document.hidden);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // Akhir animasi garis kemajuan = akhir satu putaran. Didengar langsung
  // (bukan `onAnimationEnd` React) supaya sama di peramban dan jsdom.
  const count = projects.length;
  useEffect(() => {
    const el = progressRef.current;
    if (!el) return;
    const next = () => setIndex((i) => (i + 1) % count);
    el.addEventListener("animationend", next);
    return () => el.removeEventListener("animationend", next);
  }, [index, playing, count]);

  if (projects.length === 0) {
    return (
      <div className={FRAME}>
        <RequestBar />
        <div className="px-6 pt-2 pb-7 sm:px-7">
          <p className="text-cream/75 text-base">
            The project list could not be loaded just now.
          </p>
          <Link
            href="/projects"
            className="text-ember-hot hover:text-peach focus-visible:outline-ember mt-4 inline-flex min-h-11 items-center gap-2 rounded-full font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            See all projects
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={FRAME}>
      <RequestBar count={projects.length} />

      <div className="grid border-t border-white/[0.08] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* Daftar ini pratinjau, bukan menu: tiap proyek ditautkan oleh
            kartu "Selected work" di bawah hero. Di ponsel hanya baris aktif
            yang tampil, supaya kartu tetap ringkas. */}
        <ul
          aria-label="Featured projects"
          onPointerLeave={() => setHovering(false)}
          className="grid grid-cols-[minmax(0,1fr)] content-start border-white/[0.08] py-2 sm:border-r sm:py-3"
        >
          {projects.map((p, i) => {
            const active = i === index;
            return (
              <li
                key={p.slug}
                aria-current={active ? "true" : undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  setHovering(true);
                  setIndex(i);
                }}
                className={cn(
                  "relative col-start-1 row-start-1 px-6 py-2.5 transition-colors duration-300 sm:col-auto sm:row-auto sm:px-5",
                  active
                    ? "bg-white/[0.05]"
                    : "invisible sm:visible sm:hover:bg-white/[0.03]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "bg-ember absolute inset-y-2 left-0 w-[3px] rounded-r-full transition-opacity duration-300",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "block truncate text-[15px] leading-snug font-medium tracking-[-0.01em] transition-colors duration-300",
                    active ? "text-cream" : "text-cream/55",
                  )}
                >
                  {p.title}
                </span>
                {p.category ? (
                  <span
                    className={cn(
                      "mt-0.5 block font-mono text-[10.5px] tracking-[0.14em] uppercase",
                      active ? "text-ember-hot" : "text-dust/70",
                    )}
                  >
                    {p.category}
                  </span>
                ) : null}
                {active && playing ? (
                  // Garis kemajuan sekaligus pewaktu putaran. `key` memulai
                  // ulang animasinya tiap kali sorotan berpindah.
                  <span
                    key={`${p.slug}-${index}`}
                    aria-hidden="true"
                    ref={progressRef}
                    data-testid="console-progress"
                    className="console-progress bg-ember/70 absolute inset-x-5 bottom-0 h-px origin-left"
                    style={{
                      animationDuration: `${CYCLE_MS}ms`,
                      animationPlayState: running ? "running" : "paused",
                    }}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>

        {/* Isi proyek terpilih. Hiasan dari data yang sama dengan daftar di
            sebelahnya, jadi disembunyikan dari pembaca layar. */}
        <div
          aria-hidden="true"
          className="grid grid-cols-[minmax(0,1fr)] border-t border-white/[0.08] px-6 pt-5 pb-16 font-mono text-[12.5px] leading-[1.7] sm:border-t-0 sm:px-6 sm:pt-5"
        >
          {projects.map((p, i) => (
            <pre
              key={p.slug}
              className={cn(
                "col-start-1 row-start-1 [overflow-wrap:anywhere] whitespace-normal",
                i === index ? "console-swap" : "invisible",
              )}
            >
              <ProjectJson project={p} />
            </pre>
          ))}
        </div>
      </div>

      {cycles ? (
        <button
          type="button"
          onClick={() => setChoice(!playing)}
          aria-label={
            playing ? "Pause project preview" : "Play project preview"
          }
          className="text-cream hover:bg-ember hover:text-ink focus-visible:outline-ember absolute right-4 bottom-4 inline-flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] backdrop-blur-sm transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {playing ? (
            <Pause aria-hidden="true" className="size-4" />
          ) : (
            <Play aria-hidden="true" className="size-4 translate-x-px" />
          )}
        </button>
      ) : null}
    </div>
  );
}

const FRAME =
  "relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-ink-2/70 text-cream shadow-[0_40px_90px_-40px_rgba(255,90,31,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md";

/** Bilah permintaan: metode, path, dan status respons. */
function RequestBar({ count }: { count?: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4 sm:px-5">
      <span className="flex min-w-0 items-center gap-2.5 font-mono text-[12px]">
        <span className="bg-ember text-ink rounded-full px-2 py-0.5 text-[10.5px] font-semibold tracking-[0.08em]">
          GET
        </span>
        <span className="text-cream/80 truncate">
          /api/v1/projects?featured=true
        </span>
      </span>
      {count !== undefined ? (
        <span className="text-dust flex items-center gap-2 font-mono text-[11px] tracking-[0.08em]">
          <span
            aria-hidden="true"
            className="bg-ember-hot size-1.5 rounded-full"
          />
          200 &middot; {count} {count === 1 ? "item" : "items"}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Satu proyek sebagai objek JSON berwarna; tag ditulis sebaris. Tiap baris
 * adalah blok dengan inden gantung, jadi nilai panjang yang terbungkus tetap
 * menjorok di bawah kuncinya, bukan kembali ke tepi kiri.
 */
function ProjectJson({ project }: { project: ConsoleProject }) {
  const fields: [string, string][] = [["slug", project.slug]];
  if (project.category) fields.push(["category", project.category]);
  if (project.timeline) fields.push(["timeline", project.timeline]);
  if (project.role) fields.push(["role", project.role]);

  return (
    <>
      <P>{"{"}</P>
      {fields.map(([key, value]) => (
        <Line key={key}>
          <K>{key}</K>
          <P>: </P>
          <S>{value}</S>
          <P>,</P>
        </Line>
      ))}
      <Line>
        <K>tags</K>
        <P>: [</P>
        {project.tags.map((tag, i) => (
          <Fragment key={tag}>
            <S>{tag}</S>
            {i < project.tags.length - 1 ? <P>, </P> : null}
          </Fragment>
        ))}
        <P>]</P>
      </Line>
      <P>{"}"}</P>
    </>
  );
}

/** Satu baris JSON berinden dua karakter, lanjutan barisnya empat. */
function Line({ children }: { children: ReactNode }) {
  return <span className="block pl-[4ch] -indent-[2ch]">{children}</span>;
}

function K({ children }: { children: string }) {
  return <span className="text-ember-hot">&quot;{children}&quot;</span>;
}

function S({ children }: { children: string }) {
  return <span className="text-cream">&quot;{children}&quot;</span>;
}

function P({ children }: { children: string }) {
  return <span className="text-dust">{children}</span>;
}

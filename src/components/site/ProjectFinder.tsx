"use client";

import { FinderSelect, SlotWord } from "@/components/site/FinderSelect";
import { ProjectCover } from "@/components/site/ProjectCover";
import { usePointerFine } from "@/hooks/use-pointer-fine";
import {
  ANY,
  type Combo,
  type FinderProject,
  categoriesOf,
  categoryLabel,
  combos,
  describeCombo,
  filterProjects,
  suggestions,
  surprise,
  tagsOf,
} from "@/lib/finder";
import { type Token, previewLines, toPreview } from "@/lib/jsonPreview";
import { projectsHref } from "@/lib/projectsMeta";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Shuffle } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";

/** Batas waktu fetch panel developer (ms). */
export const TIMEOUT_MS = 5_000;
/** Jeda sebelum fetch panel developer setelah pilihan berubah (ms). */
export const DEBOUNCE_MS = 250;
const SHOWN = 3;

/**
 * Kartu hero: "kalimat pencari". Pengunjung menyusun kalimat biasa —
 * "Show me [web apps ▾] built with [Go ▾]" — dan kartu proyek bersampul
 * langsung berganti.
 *
 * DATA. Penyaringan dikerjakan di KLIEN atas ringkasan semua proyek yang
 * sudah dikirim server saat render (12 proyek, beberapa KB): hasil muncul
 * seketika, tanpa memuat API untuk setiap klik, dan halaman tidak memanggil
 * apa pun saat dimuat. Kejujuran "live" dijaga panel developer: bila dibuka,
 * ia memanggil API asli `GET /projects?tag=…` (debounce, AbortController,
 * `credentials: "omit"`) dan menampilkan status, waktu, dan JSON aslinya.
 * Backend hanya menyaring menurut tag; jenis (kategori) disaring di halaman,
 * dan panel menyebutkannya.
 *
 * SLOT. Kata berpil bara yang menampilkan pilihannya — kalimat tetap
 * terbaca seperti kalimat. Tetikus/trackpad: dropdown kustom gaya Ember;
 * layar sentuh: `<select>` asli transparan di atasnya (lihat `Slot`).
 */
export function ProjectFinder({
  projects,
  apiBase = process.env.NEXT_PUBLIC_API_URL ?? "",
}: {
  projects: FinderProject[];
  apiBase?: string;
}) {
  const id = useId();
  const [combo, setCombo] = useState<Combo>({ category: ANY, tag: ANY });
  const [serial, setSerial] = useState(0);
  const [devOpen, setDevOpen] = useState(false);

  const categories = useMemo(() => categoriesOf(projects), [projects]);
  const tags = useMemo(() => tagsOf(projects), [projects]);
  const results = useMemo(
    () => filterProjects(projects, combo.category, combo.tag),
    [projects, combo],
  );
  const shown = results.slice(0, SHOWN);
  // Tanpa satu proyek pun (API tidak terjangkau saat render): kalimatnya tetap
  // ada, tetapi hasil diganti pesan yang wajar dan "Surprise me" disembunyikan.
  const noData = projects.length === 0;
  const canSurprise = combos(projects).length > 0;

  const choose = (next: Combo) => {
    setCombo(next);
    setSerial((n) => n + 1);
  };

  const viewAll = projectsHref({ tag: combo.tag || undefined });
  const summary = noData
    ? "Projects could not be loaded just now."
    : results.length === 0
      ? `No ${describeCombo(combo)} yet.`
      : `${results.length} ${results.length === 1 ? "project" : "projects"}: ${shown
          .map((p) => p.title)
          .join(", ")}${results.length > SHOWN ? ", and more" : ""}.`;

  return (
    <div className="border-cream/10 bg-ink-2/70 text-cream relative flex flex-col overflow-hidden rounded-[1.75rem] border shadow-[0_40px_90px_-40px_rgba(255,90,31,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md">
      {/* Kalimat pencari. */}
      <form
        aria-label="Find projects"
        onSubmit={(e) => e.preventDefault()}
        className="px-5 pt-6 pb-4 sm:px-7 sm:pt-7"
      >
        {/* Tinggi tetap dua baris: kata pilihan yang lebih pendek/panjang tidak
            menggeser kartu. */}
        <p className="text-cream min-h-[2.6em] text-[clamp(1.5rem,2.4vw,2.15rem)] leading-[1.3] font-medium tracking-[-0.03em]">
          Show me{" "}
          <Slot
            id={`${id}-kind`}
            label="Project type"
            value={combo.category}
            display={categoryLabel(combo.category)}
            options={[
              { value: ANY, label: "all projects" },
              ...categories.map((c) => ({ value: c, label: categoryLabel(c) })),
            ]}
            onChange={(category) => choose({ ...combo, category })}
          />{" "}
          built with{" "}
          <Slot
            id={`${id}-tech`}
            label="Technology"
            value={combo.tag}
            display={combo.tag || "anything"}
            options={[
              { value: ANY, label: "anything" },
              ...tags.map((t) => ({ value: t, label: t })),
            ]}
            onChange={(tag) => choose({ ...combo, tag })}
          />
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-dust text-sm">
            {results.length > 0 ? (
              <>
                <span className="text-cream tabular-nums">
                  {results.length}
                </span>{" "}
                {results.length === 1 ? "project" : "projects"} ·{" "}
                <Link
                  href={viewAll}
                  className="text-ember-hot hover:text-peach focus-visible:outline-ember inline-flex min-h-11 items-center gap-0.5 rounded-md font-medium focus-visible:outline-2"
                >
                  View all
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Link>
              </>
            ) : (
              "No match yet"
            )}
          </p>
          {canSurprise ? (
            <button
              type="button"
              onClick={() => {
                const next = surprise(projects, combo);
                if (next) choose(next);
              }}
              className="border-cream/15 text-cream/85 hover:bg-ember hover:text-ink hover:border-ember focus-visible:outline-ember inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Shuffle aria-hidden="true" className="size-4" />
              Surprise me
            </button>
          ) : null}
        </div>
      </form>

      {/* Hasil. Tinggi tetap: berganti tanpa menggeser hero. */}
      <div
        id={`${id}-results`}
        className="relative h-[19rem] border-t border-white/[0.08] sm:h-[15.5rem]"
      >
        {devOpen ? (
          <DevPanel apiBase={apiBase} combo={combo} />
        ) : noData ? (
          <div className="flex h-full flex-col justify-center px-5 sm:px-7">
            <p className="text-cream text-lg font-medium">
              Projects could not be loaded just now.
            </p>
            <Link
              href="/projects"
              className="text-ember-hot hover:text-peach focus-visible:outline-ember mt-3 inline-flex min-h-11 items-center gap-1 self-start rounded-md font-medium focus-visible:outline-2"
            >
              See all projects
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        ) : results.length === 0 ? (
          <Empty
            key={serial}
            combo={combo}
            tries={suggestions(projects, combo)}
            onTry={choose}
          />
        ) : (
          <ul
            key={serial}
            aria-label="Matching projects"
            className="grid h-full grid-cols-1 content-start gap-2 p-4 sm:grid-cols-3 sm:gap-3 sm:p-5"
          >
            {shown.map((p, i) => (
              <li
                key={p.slug}
                className="finder-card"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <ResultCard project={p} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-white/[0.08] px-5 sm:px-7">
        <button
          type="button"
          aria-expanded={devOpen}
          aria-controls={`${id}-results`}
          onClick={() => setDevOpen((o) => !o)}
          className="text-dust hover:text-cream focus-visible:outline-ember inline-flex min-h-11 items-center gap-1 rounded-md font-mono text-[12px] transition-colors focus-visible:outline-2"
        >
          {devOpen ? "back to projects" : "see the API response"}
          <ChevronRight
            aria-hidden="true"
            className={cn(
              "size-3.5 transition-transform motion-reduce:transition-none",
              devOpen && "rotate-90",
            )}
          />
        </button>
      </div>

      <p aria-live="polite" className="sr-only">
        {summary}
      </p>
    </div>
  );
}

/**
 * Satu slot kalimat. Dengan tetikus/trackpad: dropdown kustom gaya Ember
 * (`FinderSelect`). Dengan layar sentuh — dan di server sebelum hidrasi —
 * `<select>` asli transparan di atas kata berpil, karena pemilih bawaan
 * ponsel lebih nyaman di sana.
 */
function Slot(props: {
  id: string;
  label: string;
  value: string;
  display: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const fine = usePointerFine();
  if (!fine) return <NativeSlot {...props} />;
  return (
    <FinderSelect
      id={props.id}
      label={props.label}
      value={props.value}
      options={props.options}
      onChange={props.onChange}
    >
      <SlotWord>{props.display}</SlotWord>
    </FinderSelect>
  );
}

function NativeSlot({
  id,
  label,
  value,
  display,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  display: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <span className="has-[:focus-visible]:outline-ember relative inline-flex min-h-11 items-center rounded-full align-baseline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
      <span
        aria-hidden="true"
        className="text-ember-hot decoration-ember/60 inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-0.5 underline decoration-2 underline-offset-[0.2em] transition-colors"
      >
        {display}
        <ChevronDown className="size-[0.7em] shrink-0 opacity-80" />
      </span>
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // Ukuran huruf `<select>` dipakai peramban untuk menggambar daftar
        // pilihan bawaannya — tanpa `text-base` ia mewarisi ukuran kalimat
        // (±2.5rem) dan daftarnya jadi raksasa. 16px juga mencegah iOS
        // memperbesar halaman saat pemilih diketuk. `color-scheme: dark`
        // membuat daftar bawaan gelap, serasi dengan kartu hero.
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none font-sans text-base font-normal tracking-normal [color-scheme:dark] opacity-0"
      >
        {options.map((o) => (
          <option
            key={o.value || "any"}
            value={o.value}
            className="bg-ink text-cream text-base"
          >
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function ResultCard({ project }: { project: FinderProject }) {
  return (
    <article className="group relative grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-white/[0.04] p-2 transition-colors hover:bg-white/[0.08] sm:block sm:p-2">
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl">
        <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 motion-reduce:transition-none">
          <ProjectCover
            alt=""
            title={project.title}
            slug={project.slug}
            category={project.category}
            tags={project.tags}
            src={project.coverImageUrl}
            sizes="(min-width: 640px) 200px, 104px"
          />
        </div>
      </div>
      <div className="min-w-0 sm:px-1 sm:pt-2.5 sm:pb-1">
        <h3 className="text-cream line-clamp-2 text-[15px] leading-snug font-semibold tracking-[-0.01em]">
          <Link
            href={`/projects/${project.slug}`}
            className="focus-visible:after:outline-ember after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2"
          >
            {project.title}
          </Link>
        </h3>
        <p className="text-dust mt-1 truncate text-[12px]">
          {[project.category, project.role].filter(Boolean).join(" · ")}
        </p>
      </div>
    </article>
  );
}

function Empty({
  combo,
  tries,
  onTry,
}: {
  combo: Combo;
  tries: Combo[];
  onTry: (c: Combo) => void;
}) {
  return (
    <div className="finder-card flex h-full flex-col justify-center px-5 sm:px-7">
      <p className="text-cream text-lg font-medium">
        No {describeCombo(combo)} yet.
      </p>
      {tries.length > 0 ? (
        <p className="text-dust mt-3 flex flex-wrap items-center gap-2 text-sm">
          Try
          {tries.map((c) => (
            <button
              key={`${c.category}-${c.tag}`}
              type="button"
              onClick={() => onTry(c)}
              className="border-cream/15 text-cream hover:bg-ember hover:text-ink hover:border-ember focus-visible:outline-ember inline-flex min-h-11 items-center rounded-full border px-4 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {describeCombo(c)}
            </button>
          ))}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Panel developer: permintaan API asli untuk pilihan sekarang. Dimuat hanya
 * saat panel terbuka; pilihan yang berubah memicu fetch baru setelah jeda.
 */
function DevPanel({ apiBase, combo }: { apiBase: string; combo: Combo }) {
  const base = apiBase.trim().replace(/\/+$/, "");
  const path = combo.tag
    ? `/projects?tag=${encodeURIComponent(combo.tag)}&limit=50`
    : "/projects?limit=50";
  const [state, setState] = useState<
    | { kind: "loading" }
    | {
        kind: "ok";
        status: number;
        ms: number;
        lines: ReturnType<typeof previewLines>;
      }
    | { kind: "error"; message: string }
  >({ kind: "loading" });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // Tanpa alamat API tidak ada yang bisa diminta; pesannya dirender di
    // bawah (bukan "Loading…" selamanya).
    if (!base) return;
    const controller = new AbortController();
    let timedOut = false;
    const kill = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS + DEBOUNCE_MS);
    const go = window.setTimeout(async () => {
      if (mounted.current) setState({ kind: "loading" });
      const started = performance.now();
      try {
        const res = await fetch(`${base}${path}`, {
          credentials: "omit",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        const text = await res.text();
        let json: unknown = text;
        try {
          json = JSON.parse(text);
        } catch {
          /* bukan JSON: tampilkan apa adanya */
        }
        // Dibatalkan (pilihan berganti, panel ditutup) setelah isi diterima:
        // respons lama tidak boleh menimpa yang baru.
        if (!mounted.current || controller.signal.aborted) return;
        setState({
          kind: "ok",
          status: res.status,
          ms: performance.now() - started,
          lines: previewLines(toPreview(json)),
        });
      } catch {
        if (!mounted.current || (controller.signal.aborted && !timedOut))
          return;
        setState({
          kind: "error",
          message: timedOut
            ? `No response within ${TIMEOUT_MS / 1000} s.`
            : "The request did not reach the API.",
        });
      } finally {
        window.clearTimeout(kill);
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(kill);
      controller.abort();
    };
  }, [base, path]);

  return (
    <div
      role="region"
      aria-label="API response"
      className="finder-card flex h-full flex-col font-mono text-[12px]"
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-3 pb-2 sm:px-7">
        <span className="bg-ember text-ink rounded-full px-2 py-0.5 text-[10.5px] font-semibold">
          GET
        </span>
        <span className="text-cream/85 [overflow-wrap:anywhere]">
          /api/v1{path}
        </span>
        {state.kind === "ok" ? (
          <span className="text-dust">
            {state.status} · {Math.round(state.ms)} ms
          </span>
        ) : null}
      </p>
      <p className="text-dust px-5 pb-2 font-sans text-[12px] sm:px-7">
        The API filters by tag; the project type is filtered on this page.
      </p>
      <div
        tabIndex={0}
        className="focus-visible:outline-ember min-h-0 flex-1 overflow-auto px-5 pb-3 leading-[1.6] focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-7"
      >
        {!base ? (
          <p className="text-dust font-sans">
            The API address is not configured for this build.
          </p>
        ) : state.kind === "loading" ? (
          <p className="text-dust">Loading…</p>
        ) : state.kind === "error" ? (
          <p className="text-dust font-sans">{state.message}</p>
        ) : (
          state.lines.map((line, i) => (
            <span
              key={i}
              className="block"
              style={{
                paddingLeft: `${line.depth * 2 + 2}ch`,
                textIndent: "-2ch",
              }}
            >
              {line.tokens.map((t, j) => (
                <TokenSpan key={j} token={t} />
              ))}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

function TokenSpan({ token }: { token: Token }) {
  const color = {
    key: "text-ember-hot",
    str: "text-cream",
    num: "text-peach",
    lit: "text-peach",
    punct: "text-dust",
    more: "text-dust italic",
  }[token.kind];
  return <span className={color}>{token.text}</span>;
}

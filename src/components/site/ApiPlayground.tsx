"use client";

import {
  describeItems,
  formatBytes,
  type PreviewNode,
  previewLines,
  type Token,
  toPreview,
} from "@/lib/jsonPreview";
import { cn } from "@/lib/utils";
import { ChevronDown, CornerDownLeft } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

/**
 * Kartu hero: playground kecil untuk API publik situs ini.
 *
 * Pengunjung memilih salah satu endpoint GET publik yang memang ada di
 * backend, mengatur filternya, lalu menekan Send — permintaannya SUNGGUHAN,
 * dikirim dari peramban ke `NEXT_PUBLIC_API_URL` tanpa cookie
 * (`credentials: "omit"`). Respons ditampilkan apa adanya: status, waktu yang
 * diukur dengan `performance.now()`, jumlah item, ukuran, dan JSON aslinya
 * (dipangkas rapi, lihat `@/lib/jsonPreview`).
 *
 * Muat awal TIDAK mengirim apa pun: respons `/projects?featured=true` yang
 * sudah diambil server saat render ditampilkan sebagai "respons terakhir".
 *
 * Menjaga beban API:
 *   - satu permintaan pada satu waktu, dan jeda minimal `COOLDOWN_MS` antar
 *     kirim (tombol Send `aria-disabled` selama itu — bukan `disabled`, supaya
 *     fokus keyboard tidak terlempar dari tombolnya);
 *   - batas waktu `TIMEOUT_MS` lewat AbortController;
 *   - permintaan yang masih berjalan dibatalkan saat komponen dilepas.
 *
 * 4xx/5xx, 429 (limiter backend), batas waktu, dan gagal jaringan semuanya
 * keadaan yang ditampilkan dengan tenang di kartu — bukan galat aplikasi,
 * tidak ada toast.
 */

export const TIMEOUT_MS = 5_000;
export const COOLDOWN_MS = 1_000;

export type Endpoint =
  "projects" | "project" | "tags" | "experiences" | "healthz";

export interface RequestState {
  endpoint: Endpoint;
  /** Nama tag untuk `/projects?tag=`; kosong = tanpa filter. */
  tag: string;
  featured: boolean;
  q: string;
  slug: string;
}

/** Respons awal dari server (sudah dipangkas), atau hasil sebuah Send. */
export interface PlaygroundResponse {
  /** Path relatif terhadap basis API, mis. `/projects?featured=true`. */
  path: string;
  status: number;
  /** `null` = tidak diukur di peramban (respons dari render server). */
  ms: number | null;
  bytes: number;
  items: string | null;
  preview: PreviewNode | null;
  /** Nilai header Retry-After pada 429, bila backend mengirimnya. */
  retryAfter?: string | null;
}

type Result =
  | ({ kind: "http" } & PlaygroundResponse)
  | { kind: "timeout"; path: string; ms: number }
  | { kind: "network"; path: string; ms: number };

const ENDPOINTS: { id: Endpoint; label: string }[] = [
  { id: "projects", label: "/projects" },
  { id: "project", label: "/projects/:slug" },
  { id: "tags", label: "/tags" },
  { id: "experiences", label: "/experiences" },
  { id: "healthz", label: "/healthz" },
];

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  304: "Not Modified",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  408: "Request Timeout",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

export function statusLine(status: number): string {
  const text = STATUS_TEXT[status];
  return text ? `${status} ${text}` : String(status);
}

/** Path permintaan (relatif terhadap basis API) untuk pilihan di form. */
export function buildPath(state: RequestState): string {
  switch (state.endpoint) {
    case "projects": {
      const query = new URLSearchParams();
      if (state.tag) query.set("tag", state.tag);
      if (state.featured) query.set("featured", "true");
      if (state.q.trim()) query.set("q", state.q.trim());
      const qs = query.toString();
      return qs ? `/projects?${qs}` : "/projects";
    }
    case "project":
      return `/projects/${encodeURIComponent(state.slug)}`;
    case "tags":
      return "/tags";
    case "experiences":
      return "/experiences";
    case "healthz":
      return "/healthz";
  }
}

/**
 * Bagian path dari basis API untuk ditampilkan (`/api/v1`). Basisnya bisa URL
 * penuh atau path relatif (deploy satu-origin).
 */
export function displayBase(base: string): string {
  const trimmed = base.trim().replace(/\/+$/, "");
  try {
    return new URL(trimmed).pathname.replace(/\/+$/, "");
  } catch {
    return trimmed;
  }
}

export function ApiPlayground({
  initial,
  tags,
  projects,
  apiBase = process.env.NEXT_PUBLIC_API_URL ?? "",
}: {
  initial: PlaygroundResponse | null;
  /** Nama tag yang dipakai proyek — pilihan chip filter `tag`. */
  tags: string[];
  /** Pilihan slug untuk `/projects/:slug`. */
  projects: { slug: string; title: string }[];
  apiBase?: string;
}) {
  const id = useId();
  const [state, setState] = useState<RequestState>({
    endpoint: "projects",
    tag: "",
    featured: true,
    q: "",
    slug: projects[0]?.slug ?? "",
  });
  const [result, setResult] = useState<Result | null>(
    initial ? { kind: "http", ...initial } : null,
  );
  // Dinaikkan tiap respons baru: `key` isi JSON → animasi masuk diputar ulang.
  const [serial, setSerial] = useState(0);
  const [pending, setPending] = useState(false);
  const [cooling, setCooling] = useState(false);
  const [announce, setAnnounce] = useState("");
  // Di ponsel kontrol dilipat; di layar sm+ selalu terbuka.
  const [controlsOpen, setControlsOpen] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
      if (cooldownRef.current) clearTimeout(cooldownRef.current);
    };
  }, []);

  const base = apiBase.trim().replace(/\/+$/, "");
  const shownBase = displayBase(apiBase) || "/api/v1";
  const path = buildPath(state);
  const canSend =
    base !== "" && (state.endpoint !== "project" || state.slug !== "");
  const blocked = pending || cooling || !canSend;

  async function send() {
    if (blocked) return;
    const sentPath = path;
    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);

    setPending(true);
    setCooling(true);
    setAnnounce("Sending request…");
    cooldownRef.current = setTimeout(() => {
      if (mountedRef.current) setCooling(false);
    }, COOLDOWN_MS);

    const started = performance.now();
    let next: Result;
    try {
      const response = await fetch(`${base}${sentPath}`, {
        method: "GET",
        credentials: "omit",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      const text = await response.text();
      const ms = performance.now() - started;
      let json: unknown = undefined;
      try {
        json = text ? JSON.parse(text) : undefined;
      } catch {
        json = undefined;
      }
      next = {
        kind: "http",
        path: sentPath,
        status: response.status,
        ms,
        bytes: new TextEncoder().encode(text).length,
        items: describeItems(json),
        preview:
          json !== undefined ? toPreview(json) : text ? toPreview(text) : null,
        retryAfter: response.headers.get("Retry-After"),
      };
    } catch {
      // Dilepas di tengah jalan: tidak ada yang perlu ditampilkan.
      if (!mountedRef.current) return;
      const ms = performance.now() - started;
      next = timedOut
        ? { kind: "timeout", path: sentPath, ms }
        : { kind: "network", path: sentPath, ms };
    } finally {
      clearTimeout(timer);
      if (controllerRef.current === controller) controllerRef.current = null;
    }

    if (!mountedRef.current) return;
    setResult(next);
    setSerial((n) => n + 1);
    setPending(false);
    setAnnounce(summary(next));
  }

  const update = (patch: Partial<RequestState>) =>
    setState((s) => ({ ...s, ...patch }));

  return (
    <form
      aria-label="API playground"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      className="border-cream/10 bg-ink-2/70 text-cream relative overflow-clip rounded-[1.75rem] border shadow-[0_40px_90px_-40px_rgba(255,90,31,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md"
    >
      {/* Baris permintaan: URL lengkap yang akan dikirim + Send. */}
      <div className="flex items-center gap-3 py-3 pr-3 pl-5">
        <span className="bg-ember text-ink shrink-0 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.08em]">
          GET
        </span>
        <output
          htmlFor={`${id}-endpoint ${id}-params`}
          aria-label="Request URL"
          className="text-cream/85 min-w-0 flex-1 font-mono text-[12.5px] leading-snug break-words"
        >
          {shownBase}
          <span className="text-cream">
            <BreakableUrl path={path} />
          </span>
        </output>
        <button
          type="submit"
          aria-disabled={blocked}
          className={cn(
            "bg-ember text-ink focus-visible:outline-ember inline-flex min-h-11 w-[6.25rem] shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2",
            blocked ? "cursor-not-allowed opacity-55" : "hover:bg-ember-hot",
          )}
        >
          {pending ? "Sending…" : "Send"}
          {pending ? null : (
            <CornerDownLeft aria-hidden="true" className="size-3.5" />
          )}
        </button>
      </div>

      {/* Ponsel: kontrol dilipat supaya kartu tetap ringkas. */}
      <button
        type="button"
        aria-expanded={controlsOpen}
        aria-controls={`${id}-controls`}
        onClick={() => setControlsOpen((o) => !o)}
        className="text-cream/80 hover:text-cream focus-visible:outline-ember flex min-h-11 w-full items-center justify-between border-t border-white/[0.08] px-5 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 sm:hidden"
      >
        Edit request
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 transition-transform duration-300 motion-reduce:transition-none",
            controlsOpen && "rotate-180",
          )}
        />
      </button>

      <div
        id={`${id}-controls`}
        className={cn(
          "border-t border-white/[0.08] px-5 pt-3 pb-4",
          !controlsOpen && "max-sm:hidden",
        )}
      >
        {/* `min-w-0`: bawaan fieldset adalah `min-inline-size: min-content`, yang
            membuat baris pil melebar alih-alih bergulir. */}
        <fieldset id={`${id}-endpoint`} className="min-w-0">
          <legend className="sr-only">Endpoint</legend>
          <div className="scroll-fade -mx-5 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-5 pb-1">
            {ENDPOINTS.map((e) => (
              <Choice
                key={e.id}
                name={`${id}-endpoint`}
                checked={state.endpoint === e.id}
                onChange={() => update({ endpoint: e.id })}
                mono
              >
                {e.label}
              </Choice>
            ))}
          </div>
        </fieldset>

        {/* Tinggi tetap (dua baris kontrol) untuk semua endpoint: berganti
            endpoint tidak menggeser respons di bawahnya. */}
        <div id={`${id}-params`} className="mt-2.5 min-h-[6.25rem]">
          {state.endpoint === "projects" ? (
            <ProjectFilters id={id} state={state} tags={tags} update={update} />
          ) : state.endpoint === "project" ? (
            <label className="flex min-h-11 items-center gap-3">
              <span className="text-dust shrink-0 font-mono text-[12px]">
                slug
              </span>
              <span className="relative min-w-0 flex-1">
                <select
                  value={state.slug}
                  onChange={(e) => update({ slug: e.target.value })}
                  className="focus-visible:outline-ember text-cream h-11 w-full appearance-none rounded-full border border-white/15 bg-white/[0.05] pr-10 pl-4 font-mono text-[12.5px] focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {projects.map((p) => (
                    <option key={p.slug} value={p.slug} className="bg-ink">
                      {p.slug}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="text-dust pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2"
                />
              </span>
            </label>
          ) : (
            <p className="text-dust flex min-h-11 items-center text-sm">
              {state.endpoint === "tags"
                ? "No parameters. Returns every tag with its type."
                : state.endpoint === "experiences"
                  ? "No parameters. Returns every experience entry."
                  : "Liveness check. Shares a 60 requests/minute limit with /readyz."}
            </p>
          )}
        </div>
      </div>

      <ResponseView
        result={result}
        serial={serial}
        pending={pending}
        shownBase={shownBase}
      />

      {/* Hanya status dan waktu yang diumumkan, bukan seluruh JSON. */}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </form>
  );
}

/** URL dengan titik putus yang wajar: sesudah `?` dan `&`, bukan di tengah kata. */
function BreakableUrl({ path }: { path: string }) {
  const parts = path.split(/(?<=[?&])/);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 ? <wbr /> : null}
        </span>
      ))}
    </>
  );
}

/** Kalimat ringkas untuk pembaca layar. */
function summary(result: Result): string {
  if (result.kind === "timeout") return "No response within 5 seconds.";
  if (result.kind === "network") return "The request could not reach the API.";
  const parts = [statusLine(result.status)];
  if (result.ms !== null) parts.push(`${Math.round(result.ms)} ms`);
  if (result.items) parts.push(result.items);
  if (result.status === 429) parts.push(retryText(result.retryAfter));
  return parts.join(", ");
}

function ProjectFilters({
  id,
  state,
  tags,
  update,
}: {
  id: string;
  state: RequestState;
  tags: string[];
  update: (patch: Partial<RequestState>) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <label className="has-[:focus-visible]:outline-ember relative flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] pr-4 pl-1.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
          <input
            type="checkbox"
            role="switch"
            checked={state.featured}
            onChange={(e) => update({ featured: e.target.checked })}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="peer-checked:bg-ember relative h-8 w-12 rounded-full bg-white/15 transition-colors duration-300 motion-reduce:transition-none peer-checked:[&>span]:translate-x-4"
          >
            <span className="bg-cream absolute top-1 left-1 size-6 rounded-full shadow transition-transform duration-300 motion-reduce:transition-none" />
          </span>
          <span className="font-mono text-[12px]">featured</span>
        </label>
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search (q)</span>
          <span
            aria-hidden="true"
            className="text-dust pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-mono text-[12px]"
          >
            q=
          </span>
          <input
            type="search"
            value={state.q}
            onChange={(e) => update({ q: e.target.value })}
            maxLength={60}
            placeholder="payment"
            autoComplete="off"
            className="placeholder:text-cream/30 focus-visible:outline-ember text-cream h-11 w-full rounded-full border border-white/15 bg-white/[0.05] pr-4 pl-10 font-mono text-[12.5px] focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        </label>
      </div>
      <fieldset className="min-w-0">
        <legend className="sr-only">Tag</legend>
        <div className="scroll-fade -mx-5 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-5 pb-1">
          <Choice
            name={`${id}-tag`}
            checked={state.tag === ""}
            onChange={() => update({ tag: "" })}
          >
            Any tag
          </Choice>
          {tags.map((tag) => (
            <Choice
              key={tag}
              name={`${id}-tag`}
              checked={state.tag === tag}
              onChange={() => update({ tag })}
            >
              {tag}
            </Choice>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** Satu pilihan radio bergaya pil (bisa dipakai penuh dengan keyboard). */
function Choice({
  name,
  checked,
  onChange,
  mono,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  mono?: boolean;
  children: string;
}) {
  return (
    // `relative`: input sr-only (absolute) tetap di dalam pilnya sendiri.
    // Tanpa ini, fokus keyboard pada input yang letaknya di luar baris
    // bergulir menggeser seluruh viewport di ponsel.
    <label className="relative shrink-0 cursor-pointer">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        className={cn(
          "peer-focus-visible:outline-ember flex min-h-11 items-center rounded-full border px-3.5 whitespace-nowrap transition-colors duration-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 motion-reduce:transition-none",
          mono ? "font-mono text-[12px]" : "text-[13px] font-medium",
          checked
            ? "bg-cream text-ink border-cream"
            : "text-cream/75 hover:border-cream/40 hover:text-cream border-white/15 bg-white/[0.03]",
        )}
      >
        {children}
      </span>
    </label>
  );
}

function ResponseView({
  result,
  serial,
  pending,
  shownBase,
}: {
  result: Result | null;
  serial: number;
  pending: boolean;
  shownBase: string;
}) {
  const lines = useMemo(
    () =>
      result?.kind === "http" && result.preview
        ? previewLines(result.preview)
        : null,
    [result],
  );

  return (
    <div className="border-t border-white/[0.08]">
      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 font-mono text-[11.5px]">
        {result ? <StatusPill result={result} /> : null}
        {result ? (
          <Meta result={result} />
        ) : (
          <span className="text-dust">No response yet. Press Send.</span>
        )}
        {pending ? (
          <span className="text-ember-hot ml-auto flex items-center gap-2">
            <span
              aria-hidden="true"
              className="bg-ember-hot size-1.5 rounded-full motion-safe:animate-pulse"
            />
            sending
          </span>
        ) : null}
      </div>

      <div
        role="region"
        aria-label="Response body"
        tabIndex={0}
        className={cn(
          "focus-visible:outline-ember h-[13rem] [scrollbar-width:thin] [scrollbar-color:rgba(247,242,234,0.2)_transparent] overflow-auto px-5 pt-1 pb-5 text-[12px] leading-[1.65] transition-opacity duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 lg:h-[13.5rem]",
          pending && "opacity-45",
        )}
      >
        <div key={serial} className="console-swap">
          {result?.kind === "http" && result.status === 429 ? (
            <p className="text-peach pt-1 pb-2 text-sm leading-relaxed">
              Rate limited by the API, not an error on this page.{" "}
              {retryText(result.retryAfter)}
            </p>
          ) : null}
          {lines ? (
            <div className="font-mono">
              {lines.map((line, i) => (
                <span
                  key={i}
                  className="block"
                  style={{
                    paddingLeft: `${line.depth * 2 + 2}ch`,
                    textIndent: "-2ch",
                  }}
                >
                  {line.tokens.map((token, j) => (
                    <TokenSpan key={j} token={token} />
                  ))}
                </span>
              ))}
            </div>
          ) : result ? (
            <Notice result={result} shownBase={shownBase} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** "Try again in 12 s." dari header Retry-After (detik), bila ada. */
function retryText(retryAfter: string | null | undefined): string {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? `Try again in ${Math.ceil(seconds)} s.`
    : "Try again in a moment.";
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

function StatusPill({ result }: { result: Result }) {
  if (result.kind !== "http") {
    return (
      <span className="text-cream rounded-full bg-white/10 px-2 py-0.5 font-semibold">
        {result.kind === "timeout" ? "Timed out" : "Network error"}
      </span>
    );
  }
  const { status } = result;
  return (
    <span
      data-status={status}
      className={cn(
        "rounded-full px-2 py-0.5 font-semibold",
        status < 300
          ? "bg-ember text-ink"
          : status < 500
            ? "bg-peach text-ink"
            : "text-cream bg-white/10",
      )}
    >
      {statusLine(status)}
    </span>
  );
}

function Meta({ result }: { result: Result }) {
  const parts: string[] = [];
  if (result.kind === "http") {
    parts.push(
      result.ms === null ? "prerendered" : `${Math.round(result.ms)} ms`,
    );
    if (result.items) parts.push(result.items);
    parts.push(formatBytes(result.bytes));
  } else {
    parts.push(`${Math.round(result.ms)} ms`);
  }
  return <span className="text-dust">{parts.join(" · ")}</span>;
}

/** Isi area respons bila tidak ada JSON: batas waktu, jaringan, isi kosong. */
function Notice({ result, shownBase }: { result: Result; shownBase: string }) {
  const text =
    result.kind === "timeout"
      ? `No response within ${TIMEOUT_MS / 1000} s, so the request was cancelled.`
      : result.kind === "network"
        ? "The request did not reach the API (offline, blocked by CORS, or the server is down)."
        : "Empty response body.";
  return (
    <p className="text-dust pt-2 text-sm leading-relaxed">
      <span className="text-cream/80 font-mono">{`GET ${shownBase}${result.path}`}</span>
      <br />
      {text}
    </p>
  );
}

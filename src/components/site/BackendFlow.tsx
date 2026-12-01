"use client";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Diagram alur satu proyek sungguhan: Registrar Payment Gateway.
 *
 * Setiap label diambil dari deskripsi proyek itu ("receives payment
 * inquiries and notifications, records every payment and reliably forwards it
 * to finance, internal systems, email and Telegram"; "a single Go program";
 * PostgreSQL) — bukan arsitektur karangan. Jangan menambah simpul atau klaim
 * yang tidak ada di data proyeknya.
 *
 * Dua tampilan, hanya satu yang ada di pohon aksesibilitas pada satu waktu:
 *   - layar lebar (lg+): SVG ber-viewBox tetap. Teksnya ikut berskala seragam
 *     bersama gambarnya, jadi label yang muat di satu lebar muat di semua
 *     lebar — kotak tengah sengaja diberi ruang lebih dari label terpanjang.
 *   - di bawah lg: alur tegak dari elemen HTML biasa; teks membungkus sendiri
 *     dan tidak pernah mengecil di bawah ukuran bacanya.
 *
 * Titik bara mengalir dari registrar, singgah di gateway, lalu menyebar ke
 * keempat tujuan (SMIL di SVG, animasi CSS di versi tegak). Ada tombol jeda;
 * bila pengguna meminta gerak dikurangi, titiknya tidak dirender sama sekali
 * dan tombolnya ikut hilang.
 */
export function BackendFlow({ href }: { href?: string }) {
  const reduced = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof svg.pauseAnimations !== "function") return;
    if (paused) svg.pauseAnimations();
    else svg.unpauseAnimations();
  }, [paused, reduced]);

  return (
    <figure
      data-paused={paused ? "true" : "false"}
      className="flex h-full flex-col"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
        <figcaption className="max-w-xl">
          <span className="text-dust font-mono text-[11px] tracking-[0.18em] uppercase">
            How a payment moves
          </span>
          <h3 className="text-cream mt-3 text-[clamp(1.6rem,2.4vw,2.25rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
            Registrar Payment Gateway
          </h3>
          <p className="text-cream/70 mt-3 text-base leading-relaxed md:text-lg">
            One Go program records every payment first, then reliably forwards
            it to finance, internal systems, email and Telegram.
          </p>
        </figcaption>
        <div className="flex shrink-0 items-center gap-2">
          {href ? (
            <Link
              href={href}
              className="bg-cream text-ink hover:bg-peach group focus-visible:outline-ember inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Read the case
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
              />
            </Link>
          ) : null}
          {reduced ? null : (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play diagram" : "Pause diagram"}
              className="text-cream hover:bg-ember hover:text-ink focus-visible:outline-ember inline-flex size-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {paused ? (
                <Play aria-hidden="true" className="size-4 translate-x-px" />
              ) : (
                <Pause aria-hidden="true" className="size-4" />
              )}
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 flex flex-1 items-center lg:mt-6">
        <FlowSvg ref={svgRef} animate={!reduced} />
        <FlowStacked />
      </div>
    </figure>
  );
}

/* ---------------------------------------------------------------------------
   Versi layar lebar: SVG.
   ------------------------------------------------------------------------- */

const VIEW = { w: 760, h: 340 };
const SOURCE = { x: 0, y: 132, w: 176, h: 76 };
const HUB = { x: 262, y: 92, w: 244, h: 156 };
const MID = VIEW.h / 2;
const DEST = { x: 574, w: 186, h: 56 };
const LANES = [
  { label: "Finance", y: 46 },
  { label: "Internal systems", y: 128 },
  { label: "Email", y: 212 },
  { label: "Telegram", y: 294, icon: "/icons/telegram.svg" },
] as const;

const IN_PATH = `M${SOURCE.x + SOURCE.w} ${MID} H${HUB.x}`;
const lanePath = (y: number) =>
  `M${HUB.x + HUB.w} ${MID} C ${HUB.x + HUB.w + 46} ${MID}, ${DEST.x - 46} ${y}, ${DEST.x} ${y}`;

/** Satu putaran denyut (detik). */
const LOOP = 3.4;

function FlowSvg({
  ref,
  animate,
}: {
  ref: React.Ref<SVGSVGElement>;
  animate: boolean;
}) {
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      role="img"
      aria-label="A registrar payment notice goes into the Go payment gateway, which records every payment in PostgreSQL and forwards it to finance, internal systems, email and Telegram."
      className="hidden h-auto w-full overflow-visible lg:block"
    >
      {/* Garis */}
      <path
        d={IN_PATH}
        className="stroke-cream/25"
        strokeWidth="1.5"
        fill="none"
      />
      {LANES.map((lane) => (
        <path
          key={lane.label}
          d={lanePath(lane.y)}
          className="stroke-cream/25"
          strokeWidth="1.5"
          fill="none"
        />
      ))}

      {/* Sumber */}
      <g>
        <rect
          x={SOURCE.x}
          y={SOURCE.y}
          width={SOURCE.w}
          height={SOURCE.h}
          rx="18"
          className="fill-cream/[0.06] stroke-cream/20"
        />
        <text
          x={SOURCE.x + 22}
          y={SOURCE.y + 33}
          fontSize="17"
          fontWeight="600"
          className="fill-cream"
        >
          Registrar
        </text>
        <text
          x={SOURCE.x + 22}
          y={SOURCE.y + 55}
          fontSize="13"
          className="fill-dust"
        >
          payment notice
        </text>
      </g>

      {/* Gateway */}
      <g>
        <rect
          x={HUB.x}
          y={HUB.y}
          width={HUB.w}
          height={HUB.h}
          rx="24"
          className="fill-cream"
        />
        {animate ? (
          <rect
            x={HUB.x - 5}
            y={HUB.y - 5}
            width={HUB.w + 10}
            height={HUB.h + 10}
            rx="28"
            fill="none"
            strokeWidth="2"
            className="stroke-ember"
            opacity="0"
          >
            <animate
              attributeName="opacity"
              dur={`${LOOP}s`}
              repeatCount="indefinite"
              values="0;0;1;0;0"
              keyTimes="0;0.28;0.33;0.5;1"
            />
          </rect>
        ) : null}
        <image
          href="/icons/go.svg"
          x={HUB.x + 24}
          y={HUB.y + 24}
          width="48"
          height="18"
        />
        <text
          x={HUB.x + 24}
          y={HUB.y + 80}
          fontSize="22"
          fontWeight="600"
          letterSpacing="-0.4"
          className="fill-ink"
        >
          Payment gateway
        </text>
        <line
          x1={HUB.x + 24}
          x2={HUB.x + HUB.w - 24}
          y1={HUB.y + 100}
          y2={HUB.y + 100}
          className="stroke-ink/10"
        />
        <image
          href="/icons/postgres.svg"
          x={HUB.x + 24}
          y={HUB.y + 114}
          width="20"
          height="21"
        />
        <text
          x={HUB.x + 52}
          y={HUB.y + 129}
          fontSize="13.5"
          className="fill-stone"
        >
          records every payment
        </text>
      </g>

      {/* Tujuan */}
      {LANES.map((lane) => (
        <g key={lane.label}>
          <rect
            x={DEST.x}
            y={lane.y - DEST.h / 2}
            width={DEST.w}
            height={DEST.h}
            rx="16"
            className="fill-cream/[0.06] stroke-cream/20"
          />
          {"icon" in lane ? (
            <image
              href={lane.icon}
              x={DEST.x + 18}
              y={lane.y - 10}
              width="20"
              height="20"
            />
          ) : (
            <circle
              cx={DEST.x + 28}
              cy={lane.y}
              r="3.5"
              className="fill-ember"
            />
          )}
          <text
            x={DEST.x + 48}
            y={lane.y + 5.5}
            fontSize="15.5"
            fontWeight="500"
            className="fill-cream"
          >
            {lane.label}
          </text>
        </g>
      ))}

      {animate ? (
        <g aria-hidden="true">
          <Pulse
            path={IN_PATH}
            keyPoints="0;1;1"
            keyTimes="0;0.3;1"
            fadeTimes="0.001;0.04;0.28;0.32"
          />
          {LANES.map((lane, i) => {
            const start = 0.4 + i * 0.035;
            return (
              <Pulse
                key={lane.label}
                path={lanePath(lane.y)}
                keyPoints="0;0;1;1"
                keyTimes={`0;${start};${(start + 0.36).toFixed(3)};1`}
                fadeTimes={`${start};${(start + 0.03).toFixed(3)};0.9;0.95`}
              />
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}

/**
 * Titik bara yang berjalan sepanjang satu garis, dengan pendar lembut.
 * `keyTimes`/`keyPoints` mengatur kapan ia bergerak dalam satu putaran;
 * `fadeTimes` kapan ia muncul (0 → 1) dan hilang (1 → 0).
 */
function Pulse({
  path,
  keyPoints,
  keyTimes,
  fadeTimes,
}: {
  path: string;
  keyPoints: string;
  keyTimes: string;
  /** Lima titik waktu: mulai muncul, terlihat penuh, mulai hilang, hilang. */
  fadeTimes: string;
}) {
  return (
    <g opacity="0">
      <circle r="10" className="fill-ember/25" />
      <circle r="4.5" className="fill-ember" />
      <animateMotion
        dur={`${LOOP}s`}
        repeatCount="indefinite"
        path={path}
        keyPoints={keyPoints}
        keyTimes={keyTimes}
        calcMode="linear"
      />
      <animate
        attributeName="opacity"
        dur={`${LOOP}s`}
        repeatCount="indefinite"
        values="0;0;1;1;0;0"
        keyTimes={`0;${fadeTimes};1`}
      />
    </g>
  );
}

/* ---------------------------------------------------------------------------
   Versi tegak (di bawah lg): HTML biasa.
   ------------------------------------------------------------------------- */

function FlowStacked() {
  return (
    <ol className="flex w-full flex-col lg:hidden">
      <li className="w-full rounded-[1.25rem] border border-white/15 bg-white/[0.05] px-5 py-4 md:mx-auto md:max-w-md">
        <span className="text-cream block text-lg font-semibold">
          Registrar
        </span>
        <span className="text-dust block text-sm">payment notice</span>
      </li>

      <Connector />

      <li className="bg-cream text-ink w-full rounded-[1.5rem] px-5 py-5 md:mx-auto md:max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element -- ikon SVG lokal kecil, tidak perlu dioptimasi next/image */}
        <img src="/icons/go.svg" alt="Go" width={48} height={18} />
        <span className="mt-3 block text-2xl font-semibold tracking-[-0.03em]">
          Payment gateway
        </span>
        <span className="border-ink/10 text-stone mt-3 flex items-center gap-2.5 border-t pt-3 text-[15px]">
          {/* eslint-disable-next-line @next/next/no-img-element -- ikon SVG lokal kecil */}
          <img
            src="/icons/postgres.svg"
            alt="PostgreSQL"
            width={20}
            height={21}
          />
          records every payment
        </span>
      </li>

      <Connector />

      <li>
        <span className="sr-only">Forwards it to:</span>
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {(["Finance", "Internal systems", "Email", "Telegram"] as const).map(
            (label) => (
              <li
                key={label}
                className="text-cream flex min-h-14 items-center gap-2.5 rounded-[1rem] border border-white/15 bg-white/[0.05] px-4 py-3 text-[15px] leading-tight font-medium"
              >
                {label === "Telegram" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- ikon SVG lokal kecil
                  <img
                    src="/icons/telegram.svg"
                    alt=""
                    width={18}
                    height={18}
                    className="shrink-0"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="bg-ember size-1.5 shrink-0 rounded-full"
                  />
                )}
                {label}
              </li>
            ),
          )}
        </ul>
      </li>
    </ol>
  );
}

/** Garis tegak antarsimpul, dengan titik yang mengalir ke bawah. */
function Connector() {
  return (
    <li aria-hidden="true" className="relative mx-auto h-10 w-px bg-white/20">
      <span className="flow-drop bg-ember absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 shadow-[0_0_0_5px_rgba(255,90,31,0.25)]" />
    </li>
  );
}

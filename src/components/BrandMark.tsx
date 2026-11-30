import { cn } from "@/lib/utils";

/**
 * Tanda merek situs: satu rak server — tiga unit, satu lampu status menyala.
 * Diambil dari tema beranda (tur ruang server).
 *
 * Bentuknya HARUS sama dengan `src/app/icon.svg` (favicon); test di
 * `BrandMark.test.tsx` membandingkan keduanya supaya tidak melenceng.
 *
 * Murni dekoratif: selalu berdampingan dengan nama situs dalam teks, jadi
 * disembunyikan dari pembaca layar.
 */
export const BRAND_MARK_RECTS = [
  { x: 8, y: 8, width: 11, height: 4, fill: "#fafafa" },
  { x: 21, y: 8, width: 3, height: 4, fill: "#34d399" },
  { x: 8, y: 14, width: 16, height: 4, fill: "#fafafa" },
  { x: 8, y: 20, width: 16, height: 4, fill: "#fafafa", fillOpacity: 0.45 },
] as const;

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn("size-8 shrink-0", className)}
    >
      <rect
        x=".5"
        y=".5"
        width="31"
        height="31"
        rx="6.5"
        fill="#09090b"
        stroke="#3f3f46"
      />
      {BRAND_MARK_RECTS.map((r) => (
        <rect
          key={`${r.x}-${r.y}`}
          x={r.x}
          y={r.y}
          width={r.width}
          height={r.height}
          rx="1"
          fill={r.fill}
          fillOpacity={"fillOpacity" in r ? r.fillOpacity : undefined}
        />
      ))}
    </svg>
  );
}

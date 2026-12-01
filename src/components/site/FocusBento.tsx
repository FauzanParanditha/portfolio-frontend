import { BackendFlow } from "@/components/site/BackendFlow";
import { PROFILE } from "@/content/profile";
import { cn } from "@/lib/utils";

/**
 * Profil + bento "cara saya membangun backend". Komponen SERVER (diagramnya
 * komponen klien kecil).
 *
 * Kartu terbesar adalah diagram alur proyek sungguhan (Registrar Payment
 * Gateway); tiga angka profil mengisi sisanya. Grid memakai
 * `grid-flow-dense` dan dihitung agar tanpa celah:
 *
 *   xl (4 kolom × 3 baris = 12 sel)
 *     diagram    3×3 = 9
 *     angka 1–3  1×1 masing-masing = 3      → 9 + 3 = 12
 *
 *   md–lg (4 kolom): diagram 4 (satu baris penuh), lalu angka 1 + angka 2 +
 *   angka 3 (lebar 2) = 4.
 *
 *   ponsel (2 kolom): diagram 2, angka 1 + angka 2 = 2, angka 3 = 2.
 *
 * Semua isi berasal dari profil dan data proyek yang sudah ada; tidak ada
 * angka baru.
 */
export function FocusBento({ flowHref }: { flowHref?: string }) {
  const [years, stack, tests] = PROFILE.stats;

  return (
    <section
      id="focus"
      aria-labelledby="focus-title"
      className="bg-cream text-ink py-32 md:py-48"
    >
      <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <h2
            id="focus-title"
            className="text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.95] font-semibold tracking-[-0.045em] lg:col-span-5"
          >
            Built to stay readable.
          </h2>
          <p className="text-stone max-w-2xl text-xl leading-relaxed text-pretty md:text-2xl lg:col-span-7 lg:pt-3">
            {PROFILE.about}
          </p>
        </div>

        <div className="mt-20 grid grid-flow-dense grid-cols-2 gap-3 md:mt-28 md:grid-cols-4 md:gap-4">
          <Card
            surface="band-ink ember-glow"
            className="grain relative col-span-2 md:col-span-4 xl:col-span-3 xl:row-span-3"
          >
            <BackendFlow href={flowHref} />
          </Card>

          <Stat value={years.value} label={years.label} />
          <Stat value={stack.value} label={stack.label} />
          <Stat
            value={tests.value}
            label={tests.label}
            className="col-span-2 xl:col-span-1"
            accent
          />
        </div>
      </div>
    </section>
  );
}

function Card({
  className,
  surface = "bg-paper",
  children,
}: {
  className?: string;
  /** Kelas latar kartu; kartu gelap memakai `band-ink`. */
  surface?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        surface,
        "border-ink/[0.06] overflow-hidden rounded-[1.75rem] border p-6 shadow-[0_1px_2px_rgba(22,12,7,0.04),0_24px_48px_-32px_rgba(80,30,5,0.28)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 motion-reduce:transition-none md:p-8",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Stat({
  value,
  label,
  className,
  accent,
}: {
  value: string;
  label: string;
  className?: string;
  accent?: boolean;
}) {
  return (
    <Card
      surface={accent ? "bg-ember" : undefined}
      className={cn(
        "flex min-h-[10rem] flex-col justify-between md:min-h-[12rem] xl:min-h-0",
        accent && "border-transparent",
        className,
      )}
    >
      <span
        className={cn(
          "font-mono text-[11px] tracking-[0.18em] uppercase",
          accent ? "text-ink" : "text-stone",
        )}
      >
        {label}
      </span>
      <span className="text-[clamp(2.75rem,5vw,4.5rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">
        {value}
      </span>
    </Card>
  );
}

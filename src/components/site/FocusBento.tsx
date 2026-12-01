import { PROFILE } from "@/content/profile";
import { cn } from "@/lib/utils";

/**
 * Profil + bento "Current focus". Komponen SERVER.
 *
 * Grid bento empat kolom dengan `grid-flow-dense`, dihitung agar tanpa celah:
 *
 *   desktop (4 kolom × 3 baris = 12 sel)
 *     fokus      2×2 = 4
 *     angka 1    1×1 = 1
 *     angka 2    1×1 = 1
 *     angka 3    2×1 = 2
 *     disiplin   4×1 = 4      → 4 + 1 + 1 + 2 + 4 = 12
 *
 *   ponsel (2 kolom): fokus 2, angka 1 dan 2 masing-masing 1 (satu baris),
 *   angka 3 dan disiplin masing-masing 2 → setiap baris penuh.
 *
 * Semua isi berasal dari profil yang sudah ada; tidak ada angka baru.
 */
export function FocusBento() {
  const [years, stack, tests] = PROFILE.stats;
  const disciplines = ["Web Development", "API Engineering", "System Design"];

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
            className="grain relative col-span-2 flex min-h-[22rem] flex-col justify-between md:row-span-2 md:min-h-[30rem]"
          >
            <span className="text-dust font-mono text-[11px] tracking-[0.18em] uppercase">
              Current focus
            </span>
            <p className="text-cream max-w-[18ch] text-[clamp(1.9rem,3.4vw,3.1rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
              Scalable product features, readable code, and{" "}
              <span className="text-ember-hot">
                measurable business outcomes.
              </span>
            </p>
          </Card>

          <Stat value={years.value} label={years.label} />
          <Stat value={stack.value} label={stack.label} />
          <Stat
            value={tests.value}
            label={tests.label}
            className="col-span-2"
            accent
          />

          <Card className="col-span-2 flex flex-col gap-4 md:col-span-4 md:flex-row md:items-center md:justify-between">
            {disciplines.map((item, i) => (
              <span
                key={item}
                className="flex items-center gap-4 text-2xl font-semibold tracking-[-0.03em] md:text-3xl"
              >
                {i > 0 ? (
                  <span
                    aria-hidden="true"
                    className="bg-ember hidden size-2 rounded-full md:inline-block"
                  />
                ) : null}
                {item}
              </span>
            ))}
          </Card>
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
        "flex min-h-[11rem] flex-col justify-between md:min-h-[14rem]",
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
      <span className="text-[clamp(2.75rem,5.5vw,5rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">
        {value}
      </span>
    </Card>
  );
}

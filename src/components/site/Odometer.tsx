import { cn } from "@/lib/utils";

/**
 * Digit yang bergulir vertikal ke nilai barunya, seperti odometer. Dipakai
 * penghitung indeks /projects dan carousel beranda. Komponen tanpa state;
 * transisi CSS dimatikan bila gerak dikurangi.
 */
export function Odometer({ value }: { value: string }) {
  return (
    <span className="inline-flex">
      {value.split("").map((ch, i) => (
        <span
          key={i}
          className="relative inline-block h-[1em] overflow-hidden leading-none"
        >
          <span
            className={cn(
              "block transition-transform duration-700 motion-reduce:transition-none",
              EASE,
            )}
            style={{ transform: `translateY(-${Number(ch) * 10}%)` }}
          >
            {DIGITS.map((d) => (
              <span key={d} className="block h-[1em]">
                {d}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

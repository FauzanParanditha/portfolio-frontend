"use client";

import type { SkillGroup } from "@/lib/skills";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
import { useId, useState } from "react";

/**
 * Keahlian per kelompok (dari tag di /admin/tags) sebagai akordeon
 * horizontal: irisan tegak yang melebar saat dipilih.
 *
 * Satu irisan terbuka pada satu waktu (pola akordeon, `aria-expanded` pada
 * tombol). Di layar lebar irisan juga terbuka saat disentuh kursor; di ponsel
 * irisannya bertumpuk tegak dan dibuka dengan ketukan. Lebarnya beralih lewat
 * `flex-grow` dengan transisi CSS, yang dimatikan bila pengguna meminta gerak
 * dikurangi.
 *
 * Tanpa JavaScript irisan pertama tetap terbuka, jadi isinya tidak pernah
 * kosong.
 */
export function StackAccordion({ groups }: { groups: SkillGroup[] }) {
  const [active, setActive] = useState(0);
  const baseId = useId();

  if (groups.length === 0) return null;

  return (
    <section
      id="stack"
      aria-labelledby="stack-title"
      className="bg-cream text-ink pt-24 pb-28 md:pt-36 md:pb-40"
    >
      <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2
            id="stack-title"
            className="text-[clamp(2.75rem,5.5vw,5rem)] leading-[0.92] font-semibold tracking-[-0.05em]"
          >
            The stack
          </h2>
          <p className="text-stone max-w-md text-lg leading-relaxed">
            Go APIs, PostgreSQL, and Next.js interfaces — and the tools around
            them, grouped by where they sit.
          </p>
        </div>

        <ul className="mt-14 flex flex-col gap-3 md:mt-20 lg:h-[30rem] lg:flex-row">
          {groups.map((group, i) => {
            const open = i === active;
            const panelId = `${baseId}-panel-${i}`;
            return (
              <li
                key={group.type}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "relative overflow-hidden rounded-[1.75rem] transition-[flex-grow,background-color] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none lg:min-w-[4.75rem] lg:basis-0",
                  open
                    ? // `site-fixed`: tetap kartu gelap di kedua tema situs.
                      "band-ink site-fixed ember-glow grain lg:grow-[5]"
                    : "bg-paper border-ink/[0.06] hover:bg-sand border lg:grow",
                )}
              >
                <h3 className="h-full">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setActive(i)}
                    className={cn(
                      "flex min-h-16 w-full items-center justify-between gap-4 px-6 text-left lg:h-full lg:flex-col lg:items-start lg:justify-between lg:px-0 lg:py-7",
                      "rounded-[1.75rem] focus-visible:outline-2 focus-visible:-outline-offset-4",
                      open
                        ? "focus-visible:outline-ember"
                        : "focus-visible:outline-clay",
                    )}
                  >
                    {/* Nomor urut irisan (hiasan, bukan jumlah item — jumlahnya
                        ada di panel). Disembunyikan dari pembaca layar supaya
                        nama tombol tetap nama kelompoknya saja. */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "font-mono text-[11px] tracking-[0.18em] uppercase max-lg:ml-auto lg:pl-7",
                        open ? "text-dust" : "text-stone",
                      )}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={cn(
                        "order-first text-2xl font-semibold tracking-[-0.03em] capitalize lg:order-none lg:pl-6 lg:text-3xl lg:[writing-mode:vertical-rl]",
                        // Saat terbuka nama besar ditulis di panel; di tombol
                        // ia hanya disembunyikan SECARA VISUAL (sr-only), jadi
                        // tombol tetap bernama untuk pembaca layar.
                        open && "lg:sr-only",
                        open ? "text-cream" : "text-ink",
                      )}
                    >
                      {group.type}
                    </span>
                    <Plus
                      aria-hidden="true"
                      className={cn(
                        "size-5 shrink-0 transition-transform duration-500 motion-reduce:transition-none lg:hidden",
                        open ? "text-cream rotate-45" : "text-ink",
                      )}
                    />
                  </button>
                </h3>

                <div
                  id={panelId}
                  hidden={!open}
                  className="px-6 pb-7 lg:absolute lg:inset-x-0 lg:bottom-0 lg:px-8 lg:pb-8"
                >
                  <p className="text-dust mb-3 font-mono text-[11px] tracking-[0.18em] uppercase">
                    {group.names.length}{" "}
                    {group.names.length === 1 ? "tool" : "tools"}
                  </p>
                  <p className="text-cream mb-5 hidden text-[clamp(2.5rem,4vw,3.75rem)] leading-none font-semibold tracking-[-0.045em] capitalize lg:block">
                    {group.type}
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {group.names.map((name) => (
                      <li
                        key={name}
                        className="border-cream/20 text-cream rounded-full border bg-white/5 px-4 py-1.5 text-base"
                      >
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

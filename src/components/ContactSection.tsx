import {
  CONTACT_MAX_LENGTH,
  ContactForm,
  contactFieldLabel,
} from "@/components/contact/ContactForm";
import { AssistantCard } from "@/components/contact/AssistantCard";
import { GithubIcon, LinkedinIcon } from "@/components/icons/BrandIcons";
import { CONTACT_CHANNELS, PROFILE } from "@/content/profile";
import type { AssistantStatus } from "@/lib/server/assistant";
import { ArrowUpRight, ChevronDown } from "lucide-react";

// Diekspor ulang: batas panjang & label field kini tinggal bersama form-nya
// (ContactForm), tetapi pemakai lama mengimpornya dari berkas ini.
export { CONTACT_MAX_LENGTH, contactFieldLabel };

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ember";

interface ContactSectionProps {
  /** Status asisten AI, dibaca di server (beranda). `null` = tidak terbaca. */
  assistant?: AssistantStatus | null;
}

/**
 * Ajakan penutup beranda: judul besar, kanal langsung, kartu "Ask my
 * assistant" (mengantar ke paranditha.ai.id), dan form kontak sebagai
 * cadangan yang dibuka lewat `<details>`. Komponen SERVER; hanya kartu
 * asisten dan form-nya yang klien.
 *
 * Kanal kontak (surel, WhatsApp bila nomornya diisi, lokasi) disusun di
 * src/content/profile.ts — sumber yang sama dengan footer.
 */
export const ContactSection = ({ assistant = null }: ContactSectionProps) => {
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="band-ink ember-glow ember-reda grain relative overflow-hidden pt-32 pb-20 md:pt-48 md:pb-28"
    >
      <div className="mx-auto grid w-full max-w-[1400px] gap-16 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-14">
        <div className="flex flex-col lg:col-span-6">
          <h2
            id="contact-title"
            className="text-cream text-[clamp(3rem,7vw,7rem)] leading-[0.9] font-semibold tracking-[-0.055em]"
          >
            Let&apos;s build <span className="text-ember-hot">something</span>{" "}
            bold.
          </h2>
          <p className="text-cream/75 mt-8 max-w-lg text-lg leading-relaxed md:text-xl">
            Whether you need an interactive frontend, a scalable backend, or a
            complete digital overhaul, I am ready to discuss your next project.
          </p>

          <dl className="mt-12 flex max-w-lg flex-col">
            {CONTACT_CHANNELS.map((item) => (
              <div
                key={item.title}
                className="border-cream/10 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t py-4"
              >
                <dt className="text-dust font-mono text-[11px] tracking-[0.18em] uppercase">
                  {item.title}
                </dt>
                <dd className="text-cream min-w-0 text-lg font-medium break-words">
                  {item.href ? (
                    <a
                      href={item.href}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-sm underline-offset-4 hover:underline ${focusRing}`}
                    >
                      {item.value}
                      <ArrowUpRight
                        aria-hidden="true"
                        className="text-ember-hot size-4 shrink-0"
                      />
                    </a>
                  ) : (
                    item.value
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex gap-2">
            <a
              href={PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub profile"
              className={`border-cream/15 text-cream hover:bg-cream hover:text-ink flex size-12 items-center justify-center rounded-full border transition-colors duration-300 ${focusRing}`}
            >
              <GithubIcon className="size-5" aria-hidden="true" />
            </a>
            <a
              href={PROFILE.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn profile"
              className={`border-cream/15 text-cream hover:bg-cream hover:text-ink flex size-12 items-center justify-center rounded-full border transition-colors duration-300 ${focusRing}`}
            >
              <LinkedinIcon className="size-5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-6">
          <AssistantCard
            name={assistant?.name}
            online={assistant ? assistant.online : null}
          />

          {/* Form kontak sebagai cadangan: tertutup sampai pengunjung
              memilihnya. Kartu kertasnya `site-fixed`, jadi kolom isian dan
              tombolnya tetap terang di semua tema. */}
          <details className="group">
            <summary
              className={`text-cream hover:text-ember-hot flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-sm px-1 text-base font-medium [&::-webkit-details-marker]:hidden ${focusRing}`}
            >
              Prefer to send me a message instead?
              <ChevronDown
                aria-hidden="true"
                className="size-5 shrink-0 transition-transform duration-300 group-open:rotate-180"
              />
            </summary>
            <div className="site-fixed bg-paper text-ink mt-4 rounded-[2rem] p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] sm:p-10">
              <ContactForm />
            </div>
          </details>
        </div>
      </div>
    </section>
  );
};

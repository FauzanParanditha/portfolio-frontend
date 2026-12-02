import { GithubIcon, LinkedinIcon } from "@/components/icons/BrandIcons";
import { CONTACT_CHANNELS, CV_URL, PROFILE } from "@/content/profile";
import { cn } from "@/lib/utils";
import { ArrowUpRight, Mail } from "lucide-react";
import Link from "next/link";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ember";

/**
 * Footer situs publik: pita tinta dengan nama besar yang terpotong di bawah.
 * Komponen SERVER.
 */
export const Footer = () => {
  const currentYear = new Date().getFullYear();
  // Sumber yang sama dengan blok kontak: surel dan lokasi dari env tidak
  // boleh tampil berbeda di dua tempat pada halaman yang sama.
  const email = CONTACT_CHANNELS.find((channel) => channel.title === "Email");
  const location = CONTACT_CHANNELS.find(
    (channel) => channel.title === "Location",
  );

  const socialLinks = [
    // external: true untuk tautan http (dibuka tab baru + rel aman); mailto tidak.
    {
      icon: GithubIcon,
      href: PROFILE.githubUrl,
      label: "GitHub",
      external: true,
    },
    {
      icon: LinkedinIcon,
      href: PROFILE.linkedinUrl,
      label: "LinkedIn",
      external: true,
    },
    {
      icon: Mail,
      href: email?.href ?? "mailto:paranditha@gmail.com",
      label: "Email",
      external: false,
    },
  ];

  const quickLinks = [
    // Sama dengan navigasi atas: "Work" menuju bagian Selected work di beranda.
    { name: "Work", href: "/#work" },
    { name: "Stack", href: "/#stack" },
    { name: "Contact", href: "/#contact" },
  ];

  return (
    <footer className="band-ink border-cream/10 relative overflow-hidden border-t">
      <div className="mx-auto w-full max-w-[1400px] px-5 pt-24 sm:px-8 md:pt-32 lg:px-14">
        <div className="border-cream/10 grid gap-14 border-b pb-16 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="text-cream max-w-md text-2xl leading-snug font-medium tracking-tight md:text-3xl">
              I build web applications that stay maintainable as they grow.
            </p>
            {CV_URL ? (
              <a
                href={CV_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "text-ember-hot mt-8 inline-flex min-h-11 items-center gap-1.5 rounded-full text-lg font-medium underline-offset-8 hover:underline",
                  focusRing,
                )}
              >
                Download CV
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>
            ) : null}
          </div>

          <nav
            aria-label="Footer"
            className="md:col-span-3 md:col-start-8 lg:col-span-2 lg:col-start-9"
          >
            <ul className="flex flex-col gap-1">
              {quickLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className={cn(
                      "text-cream/80 hover:text-cream flex min-h-11 items-center rounded-sm text-lg transition-colors",
                      focusRing,
                    )}
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Social" className="md:col-span-2">
            <ul className="flex flex-col gap-1">
              {socialLinks.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    {...(social.external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className={cn(
                      "text-cream/80 hover:text-cream flex min-h-11 items-center gap-3 rounded-sm text-lg transition-colors",
                      focusRing,
                    )}
                  >
                    <social.icon className="size-4" aria-hidden="true" />
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="text-dust flex flex-col gap-2 py-8 font-mono text-[11px] tracking-[0.18em] uppercase tabular-nums sm:flex-row sm:justify-between">
          <p>© {currentYear} Fauzan Paranditha</p>
          <p>{(location?.value ?? "Tangerang Selatan, ID").toUpperCase()}</p>
          <p>All rights reserved</p>
        </div>
      </div>

      {/* Nama raksasa yang terpotong tepi bawah: penutup halaman. Hiasan —
          namanya sudah dibaca di atas. */}
      <div
        aria-hidden="true"
        className="pointer-events-none -mb-[0.22em] text-center leading-none font-semibold tracking-[-0.06em] select-none"
      >
        <span className="from-ember-hot via-ember to-rust inline-block bg-gradient-to-b bg-clip-text text-[clamp(4rem,19.5vw,22rem)] text-transparent">
          paranditha
        </span>
      </div>
    </footer>
  );
};

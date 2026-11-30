"use client";

import { Button } from "@/components/ui/button";
import { useDashboardOverview } from "@/hooks/use-dashboard-overview";
import { ArrowRight, Briefcase, FolderOpen, Mail } from "lucide-react";
import Link from "next/link";

// Tanggal ditulis dengan locale tetap: tampilan tidak boleh berubah-ubah
// mengikuti bahasa peramban, dan teks UI lainnya berbahasa Inggris.
const serverTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatServerTime(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : serverTimeFormat.format(date);
}

const cardClass =
  "border-border bg-card rounded-xl border p-5 transition-colors";

const AdminOverview = () => {
  const { overview, isLoading, error, mutate } = useDashboardOverview();

  const recentDays = overview?.system.recentDays ?? 7;
  const stats = [
    {
      icon: FolderOpen,
      label: "Projects",
      href: "/admin/projects",
      value: overview?.projects.total,
      details: overview
        ? [
            `${overview.projects.featured} featured`,
            `${overview.projects.recentCount} new`,
          ]
        : [],
      attention: false,
    },
    {
      icon: Briefcase,
      label: "Experience",
      href: "/admin/experiences",
      value: overview?.experiences.total,
      details: overview
        ? [
            `${overview.experiences.current} current`,
            `${overview.experiences.recentCount} new`,
          ]
        : [],
      attention: false,
    },
    {
      icon: Mail,
      label: "Messages",
      href: "/admin/contact-messages",
      value: overview?.contactMessages.total,
      details: overview
        ? [
            `${overview.contactMessages.unread} unread`,
            `${overview.contactMessages.recentCount} new`,
          ]
        : [],
      // Satu-satunya angka yang menuntut tindakan: pesan yang belum dibaca.
      attention: (overview?.contactMessages.unread ?? 0) > 0,
    },
  ];

  const serverTime = overview
    ? formatServerTime(overview.system.serverTime)
    : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            What is on the site, and what is new in the last {recentDays} days.
          </p>
        </div>
        {serverTime ? (
          <p className="text-muted-foreground font-mono text-xs tabular-nums">
            Server time {serverTime}
          </p>
        ) : null}
      </div>

      {error ? (
        // Galat ditampilkan di tempat datanya seharusnya berada, dengan jalan
        // keluar — bukan angka nol yang tampak seperti data sungguhan.
        <div role="alert" className={`${cardClass} space-y-3`}>
          <p className="font-medium">The overview could not be loaded.</p>
          <p className="text-muted-foreground text-sm">
            Something went wrong while loading it. Your content is not affected.
          </p>
          <Button size="sm" variant="outline" onClick={() => mutate()}>
            Try again
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => (
            <li key={stat.label}>
              <Link
                href={stat.href}
                className={`${cardClass} group hover:border-foreground/40 focus-visible:outline-ring block focus-visible:outline-2 focus-visible:outline-offset-2`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="eyebrow light:text-zinc-600 flex items-center gap-2">
                    <stat.icon aria-hidden="true" className="size-4" />
                    {stat.label}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="text-muted-foreground group-hover:text-foreground size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </div>

                {isLoading || stat.value === undefined ? (
                  // Kerangka seukuran isinya: kartu tidak melompat saat data tiba.
                  <div aria-hidden="true" className="mt-5 space-y-3">
                    <div className="bg-muted h-9 w-14 animate-pulse rounded motion-reduce:animate-none" />
                    <div className="bg-muted h-4 w-36 animate-pulse rounded motion-reduce:animate-none" />
                  </div>
                ) : (
                  <>
                    <p className="stat-num mt-5 text-4xl leading-9 font-semibold">
                      {stat.value}
                    </p>
                    <p className="text-muted-foreground mt-3 flex h-4 items-center gap-2 text-sm">
                      {stat.attention ? (
                        <span
                          aria-hidden="true"
                          className="light:bg-amber-500 size-2 shrink-0 rounded-full bg-amber-400"
                        />
                      ) : null}
                      <span className={stat.attention ? "text-foreground" : ""}>
                        {stat.details[0]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stat.details[1]}</span>
                    </p>
                  </>
                )}
                {isLoading ? <span className="sr-only">Loading</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AdminOverview;

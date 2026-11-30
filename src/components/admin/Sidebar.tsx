"use client";

import { BrandMark } from "@/components/BrandMark";
import { Role } from "@/context/AdminAuthContext";
import { cn } from "@/lib/utils";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { NAV_ITEMS, NavItem } from "./sidebar.config";

export const adminFocusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Apakah `item` (atau salah satu anaknya) adalah halaman yang sedang dibuka.
 * Fungsi murni supaya bisa diuji dan dipakai bersama oleh sidebar desktop,
 * laci di ponsel, dan judul di bilah atas.
 */
export const isItemActive = (pathname: string, item: NavItem): boolean => {
  const href = item.href;

  const activeSelf =
    !!href &&
    // Akar admin hanya aktif bila persis: kalau tidak, "Dashboard" ikut
    // menyala di SEMUA halaman admin (itulah yang dulu terjadi di ponsel).
    (href === "/admin"
      ? pathname === "/admin"
      : pathname === href || pathname.startsWith(href + "/"));

  return (
    activeSelf || (item.items ?? []).some((c) => isItemActive(pathname, c))
  );
};

/** Label halaman admin yang sedang dibuka, untuk bilah atas. */
export const activeNavLabel = (pathname: string): string | null => {
  const walk = (items: NavItem[]): string | null => {
    for (const it of items) {
      const child = it.items ? walk(it.items) : null;
      if (child) return child;
      if (it.href && isItemActive(pathname, { ...it, items: undefined })) {
        return it.label;
      }
    }
    return null;
  };
  return walk(NAV_ITEMS);
};

const itemClass = (active: boolean) =>
  cn(
    "relative flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-sm transition-colors",
    adminFocusRing,
    active
      ? "bg-accent text-foreground font-medium"
      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
  );

/**
 * Isi sidebar admin. Dipakai apa adanya di kolom kiri (desktop) dan di dalam
 * laci (ponsel) — satu sumber, supaya keduanya tidak lagi berbeda perilaku.
 *
 * @param onNavigate dipanggil saat sebuah tautan diklik (laci menutup dirinya).
 */
export function Sidebar({
  role,
  onNavigate,
}: {
  role?: Role;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  const allowed = (roles?: Role[]) =>
    !roles || roles.length === 0 || (role ? roles.includes(role) : true);

  // Grup yang memuat halaman aktif terbuka sejak awal.
  const defaultOpenKeys = useMemo(() => {
    const keys: Record<string, boolean> = {};
    const walk = (items: NavItem[]) => {
      for (const it of items) {
        if (!it.items?.length) continue;
        if (isItemActive(pathname, it))
          keys[it.key ?? it.href ?? it.label] = true;
        walk(it.items);
      }
    };
    walk(NAV_ITEMS);
    return keys;
  }, [pathname]);

  // Hanya pilihan pengguna yang disimpan; bawaannya diturunkan dari halaman
  // yang sedang dibuka, jadi grup ikut terbuka saat berpindah halaman.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isGroupOpen = (key: string) =>
    toggled[key] ?? defaultOpenKeys[key] ?? false;
  const toggle = (key: string) =>
    setToggled((p) => ({ ...p, [key]: !isGroupOpen(key) }));

  const renderItems = (items: NavItem[], level = 0) => (
    <ul
      className={cn(
        "space-y-0.5",
        level > 0 && "border-border mt-0.5 ml-4 border-l pl-2",
      )}
    >
      {items
        .filter((i) => allowed(i.roles))
        .map((item) => {
          const key = item.key ?? item.href ?? item.label;
          const active = isItemActive(pathname, item);
          const Icon = item.icon;

          if (!item.items?.length) {
            if (!item.href) return null;
            return (
              <li key={key}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={itemClass(active)}
                >
                  {Icon ? <Icon className="size-4 shrink-0" /> : null}
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          }

          const isOpen = isGroupOpen(key);
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-expanded={isOpen}
                className={cn(itemClass(active), "justify-between text-left")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {Icon ? <Icon className="size-4 shrink-0" /> : null}
                  <span className="truncate">{item.label}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 transition-transform motion-reduce:transition-none",
                    isOpen && "rotate-180",
                  )}
                />
              </button>
              {isOpen ? renderItems(item.items, level + 1) : null}
            </li>
          );
        })}
    </ul>
  );

  return (
    <div className="flex h-full flex-col">
      <Link
        href="/admin"
        onClick={onNavigate}
        className={cn(
          "flex h-14 shrink-0 items-center gap-2.5 px-4",
          adminFocusRing,
        )}
      >
        <BrandMark className="size-7" />
        <span className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight">
            PARANDITHA
          </span>
          <span className="text-muted-foreground mt-1 font-mono text-[10px] tracking-[0.2em] uppercase">
            Admin
          </span>
        </span>
      </Link>

      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-2 py-3">
        {renderItems(NAV_ITEMS)}
      </nav>

      <div className="border-border border-t p-2">
        <Link
          href="/"
          onClick={onNavigate}
          className={cn(itemClass(false), "justify-between")}
        >
          View site
          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      </div>
    </div>
  );
}

"use client";

import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Role } from "@/context/AdminAuthContext";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { activeNavLabel, adminFocusRing, Sidebar } from "./Sidebar";
import { UserMenu } from "./UserMenu";

export function Topbar({ role }: { role?: Role }) {
  const pathname = usePathname();
  // Laci dikendalikan di sini supaya bisa menutup dirinya saat sebuah tautan
  // diklik; tanpa itu laci tetap menutupi halaman yang baru dibuka.
  const [open, setOpen] = useState(false);
  const current = activeNavLabel(pathname);

  return (
    <div className="flex h-14 items-center gap-2 px-3 md:px-6">
      {/* Laci navigasi untuk layar sempit */}
      <div className="md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open menu"
              className={`text-muted-foreground hover:text-foreground flex size-11 items-center justify-center rounded-md transition-colors ${adminFocusRing}`}
            >
              <Menu aria-hidden="true" className="size-5" />
            </button>
          </SheetTrigger>

          {/* `title` memberi laci nama yang dibacakan pembaca layar. */}
          <SheetContent
            side="left"
            title="Navigation menu"
            className="bg-sidebar text-sidebar-foreground border-border h-dvh w-[86vw] max-w-xs p-0"
            // Tombol tutup bawaan hanya 16px: diperbesar menjadi area sentuh 44px.
            closeClassName="top-1.5 right-1.5 flex size-11 items-center justify-center rounded-md"
          >
            <Sidebar role={role} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>

      {/* Konteks lokasi — bukan judul halaman (tiap halaman punya <h1> sendiri). */}
      <p className="flex min-w-0 items-center gap-2 font-mono text-[11px] tracking-[0.2em] uppercase">
        <span className="text-muted-foreground hidden sm:inline">Admin</span>
        {current ? (
          <>
            <span
              aria-hidden="true"
              className="text-muted-foreground hidden sm:inline"
            >
              /
            </span>
            <span className="text-foreground truncate">{current}</span>
          </>
        ) : null}
      </p>

      <div className="ml-auto flex items-center">
        <ThemeToggle />
        <UserMenu />
      </div>
    </div>
  );
}

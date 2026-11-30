"use client";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { LogOut } from "lucide-react";
import { adminFocusRing } from "./Sidebar";

export function UserMenu() {
  const { user, logout } = useAdminAuth();

  // Inisial dari nama untuk avatar fallback; "U" bila /me belum termuat.
  const initial = user?.name?.trim().charAt(0).toUpperCase() || "U";

  return (
    <DropdownMenu>
      {/* Area sentuh 44px; cincin fokus tetap terlihat (dulu dimatikan). */}
      <DropdownMenuTrigger
        aria-label="Account menu"
        className={`flex size-11 items-center justify-center rounded-full ${adminFocusRing}`}
      >
        <Avatar className="border-border size-8 border">
          <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-medium">
            {initial}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col gap-1">
            <span className="text-foreground truncate text-sm font-medium">
              {user?.name ?? "—"}
            </span>
            <span className="text-muted-foreground truncate text-xs">
              {user?.email ?? ""}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer gap-2" onClick={logout}>
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminContactMessages } from "@/hooks/use-admin-contact-messages";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { ContactMessage, ContactReadFilter } from "@/types/contact";
import { motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Mail,
  MailOpen,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

const PAGE_SIZE = 10;

// Format tanggal ringkas; locale tetap, sama dengan dashboard (teks UI berbahasa Inggris).
function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Peta filter status -> parameter isRead untuk backend.
function filterToIsRead(filter: ContactReadFilter): boolean | undefined {
  if (filter === "unread") return false;
  if (filter === "read") return true;
  return undefined;
}

const STATUS_TABS: { key: ContactReadFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "read", label: "Read" },
];

const AdminContactMessages = () => {
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ContactReadFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");

  // Debounce input pencarian agar tidak menembak API tiap ketikan.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { messages, meta, isLoading, error, markRead, deleteOne } =
    useAdminContactMessages({
      page,
      limit: PAGE_SIZE,
      q: q || undefined,
      isRead: filterToIsRead(filter),
    });

  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ContactMessage | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  // Minimal 1: untuk daftar kosong backend mengirim totalPages = 0
  // (ceil(0 / limit)). Dengan 0, penjaga `page > totalPages` di bawah selalu
  // benar dan setPage saat render berulang tanpa henti ("Too many re-renders").
  const totalPages = Math.max(1, meta?.totalPages ?? 1);
  const total = meta?.total ?? 0;

  // Clamp halaman ke totalPages agar tidak terjebak di halaman kosong
  // (mis. setelah menghapus pesan terakhir di halaman > 1).
  //
  // Ini pola "adjusting state during render" yang direkomendasikan React:
  // React membuang hasil render ini dan langsung merender ulang dengan nilai
  // baru, sehingga halaman kosong tidak pernah sempat tampil. Versi useEffect
  // sebelumnya menimbulkan render berantai (dan sekilas halaman kosong).
  // Guard `page > totalPages` menjamin penyesuaian ini konvergen — SELAMA
  // totalPages >= 1 (lihat di atas): sesudah setPage(totalPages) ia salah.
  //
  // HANYA bila `meta` ada. Saat nomor halaman berganti, SWR belum punya data
  // untuk kunci yang baru, jadi `meta` kosong dan totalPages jatuh ke 1. Tanpa
  // syarat ini, menekan "Next" langsung dikembalikan ke halaman 1 sebelum
  // halaman 2 sempat diminta — tombolnya tampak tidak berfungsi.
  if (meta && page > totalPages) {
    setPage(totalPages);
  }

  // Empty-state kontekstual: bedakan hasil filter/pencarian kosong vs benar-benar kosong.
  const isFiltered = q !== "" || filter !== "all";

  const changeFilter = (next: ContactReadFilter) => {
    setFilter(next);
    setPage(1);
  };

  // Tandai satu pesan sebagai dibaca. Error sudah ditangani interceptor
  // adminClient (menampilkan toast), jadi di sini cukup toast sukses.
  const handleMarkRead = async (msg: ContactMessage) => {
    if (msg.isRead) return;
    setBusyId(msg.id);
    try {
      await markRead(msg.id, true);
      toast({
        title: "Marked as read",
        description: `The message from ${msg.name} is marked as read.`,
        variant: "success",
      });
    } catch {
      // toast error sudah dimunculkan interceptor adminClient
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const msg = pendingDelete;
    setBusyId(msg.id);
    try {
      await deleteOne(msg.id);
      toast({
        title: "Message deleted",
        description: `The message from ${msg.name} was deleted.`,
        variant: "success",
      });
      setPendingDelete(null);
      if (selected?.id === msg.id) setSelected(null);
    } catch {
      // toast error sudah dimunculkan interceptor adminClient
    } finally {
      setBusyId(null);
    }
  };

  // Buka detail pesan; jika belum dibaca, tandai dibaca otomatis.
  // Guard `busyId` mencegah PATCH /read ganda saat klik cepat.
  const openDetail = (msg: ContactMessage) => {
    setSelected(msg);
    if (!msg.isRead && busyId !== msg.id) {
      setBusyId(msg.id);
      void markRead(msg.id, true)
        .catch(() => {
          // diabaikan: interceptor sudah menoast error
        })
        .finally(() => setBusyId(null));
    }
  };

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="mb-1 text-2xl font-semibold tracking-tight">
              Messages
            </h1>
            <p className="text-muted-foreground">
              Inbox from the contact form
              {total > 0
                ? ` • ${total} ${total === 1 ? "message" : "messages"}`
                : ""}
            </p>
          </div>
        </div>

        {/* Kontrol: pencarian + filter status */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="contact-search">Search messages</Label>
            <div className="relative">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                id="contact-search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, email or subject…"
                className="pl-9"
              />
            </div>
          </div>

          <div
            className="border-border bg-card flex items-center gap-1 rounded-lg border p-1"
            role="group"
            aria-label="Filter by read status"
          >
            {STATUS_TABS.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => changeFilter(tab.key)}
                  aria-pressed={active}
                  className={cn(
                    "focus-visible:ring-ring min-h-11 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-hidden",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* State: error */}
        {error ? (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/5 text-destructive rounded-xl border p-6 text-sm"
          >
            Messages could not be loaded. Reload the page to try again.
          </div>
        ) : isLoading ? (
          // State: loading (skeleton, bukan spinner generik)
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="border-border bg-card rounded-xl border p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="bg-muted h-4 w-40 animate-pulse rounded" />
                  <div className="bg-muted h-4 w-24 animate-pulse rounded" />
                </div>
                <div className="bg-muted mb-2 h-4 w-2/3 animate-pulse rounded" />
                <div className="bg-muted h-3 w-full animate-pulse rounded" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          // State: empty
          <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
            <Mail
              className="text-muted-foreground mx-auto mb-3 h-8 w-8"
              aria-hidden="true"
            />
            <p className="text-muted-foreground">
              {isFiltered ? "No messages match" : "No messages yet"}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {messages.map((msg, index) => (
              <motion.li
                key={msg.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className={cn(
                  "rounded-xl border p-4 shadow-xs transition-colors",
                  // Yang belum dibaca lebih menonjol di KEDUA tema: permukaan
                  // kartu penuh + garis tepi tegas. (Dulu `bg-primary/3`,
                  // yang di tema terang justru tampak lebih kusam dari yang
                  // sudah dibaca.)
                  msg.isRead
                    ? "border-border bg-card/50"
                    : "border-primary/50 bg-card",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openDetail(msg)}
                    className="focus-visible:ring-ring min-w-0 flex-1 text-left focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden"
                  >
                    <div className="mb-1 flex items-center gap-2">
                      {!msg.isRead && (
                        <span
                          className="bg-primary h-2 w-2 shrink-0 rounded-full"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          "text-foreground truncate",
                          msg.isRead ? "font-medium" : "font-semibold",
                        )}
                      >
                        {msg.name}
                      </span>
                      <span className="text-muted-foreground truncate text-sm">
                        {msg.email}
                      </span>
                      <span
                        className={cn(
                          "ml-1 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                          msg.isRead
                            ? "bg-muted text-muted-foreground"
                            : "bg-primary/10 text-primary",
                        )}
                      >
                        {msg.isRead ? "Read" : "Unread"}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mb-1 truncate",
                        msg.isRead
                          ? "text-muted-foreground"
                          : "text-foreground font-medium",
                      )}
                    >
                      {msg.subject}
                    </p>
                    <p className="text-muted-foreground line-clamp-1 text-sm">
                      {msg.message}
                    </p>
                  </button>

                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className="text-muted-foreground text-xs whitespace-nowrap">
                      {formatDate(msg.createdAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      {!msg.isRead && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleMarkRead(msg)}
                          disabled={busyId === msg.id}
                          aria-label={`Mark the message from ${msg.name} as read`}
                          className="text-muted-foreground hover:text-foreground gap-1"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">Mark as read</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPendingDelete(msg)}
                        disabled={busyId === msg.id}
                        aria-label={`Delete the message from ${msg.name}`}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.li>
            ))}
          </ul>
        )}

        {/* Pagination */}
        {!isLoading && !error && messages.length > 0 && totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between">
            <p className="text-muted-foreground text-sm">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="gap-1"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="gap-1"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Dialog detail pesan */}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-foreground flex items-center gap-2">
                  <MailOpen
                    className="text-muted-foreground h-5 w-5"
                    aria-hidden="true"
                  />
                  {selected.subject}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  From {selected.name} • {formatDate(selected.createdAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
                    Email
                  </p>
                  <a
                    href={`mailto:${selected.email}`}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {selected.email}
                  </a>
                </div>
                <div>
                  <p className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
                    Message
                  </p>
                  <p className="text-foreground wrap-break-word whitespace-pre-wrap">
                    {selected.message}
                  </p>
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setPendingDelete(selected)}
                  className="gap-1"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog konfirmasi hapus */}
      <Dialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Delete this message?
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {pendingDelete
                ? `The message from ${pendingDelete.name} will be deleted permanently. This cannot be undone.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setPendingDelete(null)}
              disabled={!!busyId}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={!!busyId}
              className="gap-1"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {busyId ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminContactMessages;

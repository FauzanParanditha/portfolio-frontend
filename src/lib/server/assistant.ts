import { ASSISTANT } from "@/content/profile";

/**
 * Status asisten AI untuk kartu "Ask my assistant" di bagian kontak.
 *
 * Dibaca DI SISI SERVER dari endpoint publik halaman asisten
 * (`/api/publik/status`) — browser tidak bisa membacanya sendiri karena
 * endpoint itu tidak membuka CORS. Permintaan dikirim tanpa cookie, jadi
 * hasilnya sama untuk semua pengunjung dan aman di-cache bersama halaman.
 *
 * Dari jawabannya hanya diambil dua hal: nama asisten dan apakah chat-nya
 * sedang menerima pertanyaan. Riwayat pesan, sisa jatah, dan data pengunjung
 * tidak dipakai.
 */
export interface AssistantStatus {
  name: string;
  /** `true` = chat publik aktif dan menerima pertanyaan. */
  online: boolean;
}

const REVALIDATE_SECONDS = 300;
const TIMEOUT_MS = 3000;
const NAME_MAX_LENGTH = 40;

/**
 * Ubah jawaban mentah menjadi status. Bentuk yang tidak dikenal = `null`
 * (kartu tetap tampil, tanpa titik status), bukan galat.
 */
export function parseAssistantStatus(raw: unknown): AssistantStatus | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (typeof data.enabled !== "boolean") return null;

  const rawName =
    typeof data.assistantName === "string" ? data.assistantName.trim() : "";
  const name =
    rawName && rawName.length <= NAME_MAX_LENGTH ? rawName : ASSISTANT.name;

  // `canChat` tidak selalu dikirim; bila tidak ada, `enabled` yang menentukan.
  const canChat = typeof data.canChat === "boolean" ? data.canChat : true;
  return { name, online: data.enabled && canChat };
}

/** Tidak pernah melempar: kegagalan apa pun = `null`. */
export async function getAssistantStatus(): Promise<AssistantStatus | null> {
  try {
    const res = await fetch(`${ASSISTANT.url}/api/publik/status`, {
      next: { revalidate: REVALIDATE_SECONDS },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[asisten] status membalas ${res.status}`);
      return null;
    }
    return parseAssistantStatus(await res.json());
  } catch (err) {
    console.warn(
      "[asisten] status tidak terbaca:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

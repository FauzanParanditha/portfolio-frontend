/**
 * Kartu mana yang selebar dua kolom pada grid dua kolom indeks proyek, supaya
 * tidak ada sel kosong di baris mana pun:
 *
 * - tiga kartu atau lebih: kartu pertama melebar (kartu "utama");
 * - bila sisa kartu bersebelahan berjumlah ganjil, kartu terakhir ikut
 *   melebar dan menutup baris terakhir.
 *
 * Dikembalikan per indeks kartu: `true` = `md:col-span-2`.
 */
export function wideCards(count: number): boolean[] {
  if (count <= 0) return [];
  const leadWide = count >= 3;
  const rest = count - (leadWide ? 1 : 0);
  return Array.from({ length: count }, (_, i) => {
    if (leadWide && i === 0) return true;
    return i === count - 1 && rest % 2 === 1;
  });
}

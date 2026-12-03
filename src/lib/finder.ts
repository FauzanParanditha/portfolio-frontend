/**
 * Logika "kalimat pencari" di hero beranda (ProjectFinder): "Show me [jenis]
 * built with [teknologi]". Fungsi murni atas ringkasan proyek dari server,
 * supaya bisa diuji dan tidak perlu fetch saat halaman dimuat.
 */

export interface FinderProject {
  slug: string;
  title: string;
  category?: string;
  role?: string;
  tags: string[];
  coverImageUrl?: string;
}

/** Nilai pilihan "semua" untuk kedua slot. */
export const ANY = "";

/** Kategori yang benar-benar dipakai proyek, urut abjad. */
export function categoriesOf(projects: FinderProject[]): string[] {
  const set = new Set<string>();
  for (const p of projects) if (p.category) set.add(p.category);
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** Teknologi (tag) yang dipakai proyek, urut abjad. */
export function tagsOf(projects: FinderProject[]): string[] {
  const set = new Set<string>();
  for (const p of projects) for (const t of p.tags) set.add(t);
  return [...set].sort((a, b) => a.localeCompare(b));
}

/**
 * Label jamak untuk slot jenis: "Web App" → "web apps", "API" → "APIs",
 * "Website" → "websites". Pilihan kosong → "projects".
 */
export function categoryLabel(category: string): string {
  if (!category) return "projects";
  if (/^[A-Z0-9]+$/.test(category)) return `${category}s`;
  const lower = category.toLowerCase();
  return lower.endsWith("s") ? lower : `${lower}s`;
}

/** Proyek yang cocok dengan pilihan (kosong = semua). */
export function filterProjects(
  projects: FinderProject[],
  category: string,
  tag: string,
): FinderProject[] {
  const t = tag.toLowerCase();
  return projects.filter(
    (p) =>
      (!category || p.category === category) &&
      (!tag || p.tags.some((x) => x.toLowerCase() === t)),
  );
}

export interface Combo {
  category: string;
  tag: string;
}

/** Semua pasangan (kategori, teknologi) yang PASTI punya hasil. */
export function combos(projects: FinderProject[]): Combo[] {
  const seen = new Set<string>();
  const out: Combo[] = [];
  for (const p of projects) {
    if (!p.category) continue;
    for (const tag of p.tags) {
      const key = `${p.category}\u0000${tag}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ category: p.category, tag });
    }
  }
  return out;
}

/**
 * Pilihan acak yang punya hasil dan berbeda dari pilihan sekarang.
 * `random` disuntikkan supaya bisa diuji.
 */
export function surprise(
  projects: FinderProject[],
  current: Combo,
  random: () => number = Math.random,
): Combo | null {
  const all = combos(projects).filter(
    (c) => c.category !== current.category || c.tag !== current.tag,
  );
  if (all.length === 0) return null;
  return all[Math.floor(random() * all.length) % all.length];
}

/**
 * Saran untuk keadaan kosong: kombinasi berhasil terdekat — teknologi yang
 * sama di jenis lain, lalu jenis yang sama dengan teknologi lain. Maksimal
 * `limit`.
 */
export function suggestions(
  projects: FinderProject[],
  current: Combo,
  limit = 2,
): Combo[] {
  const out: Combo[] = [];
  const push = (c: Combo) => {
    if (out.length >= limit) return;
    if (out.some((o) => o.category === c.category && o.tag === c.tag)) return;
    if (filterProjects(projects, c.category, c.tag).length === 0) return;
    out.push(c);
  };
  if (current.tag) {
    push({ category: ANY, tag: current.tag });
    for (const c of categoriesOf(filterProjects(projects, ANY, current.tag)))
      push({ category: c, tag: current.tag });
  }
  if (current.category) {
    push({ category: current.category, tag: ANY });
    for (const t of tagsOf(filterProjects(projects, current.category, ANY)))
      push({ category: current.category, tag: t });
  }
  return out;
}

/** Kalimat pendek untuk pilihan, mis. "Go-powered websites". */
export function describeCombo(c: Combo): string {
  const kind = categoryLabel(c.category);
  return c.tag ? `${c.tag}-powered ${kind}` : `all ${kind}`;
}

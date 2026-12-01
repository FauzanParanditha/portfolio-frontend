/**
 * Pratinjau JSON yang dipangkas — untuk menampilkan respons API asli di ruang
 * sempit (playground di hero) tanpa mengirim atau menggambar seluruh isinya.
 *
 * Fungsi murni, tanpa React: dipakai di SERVER (respons awal yang sudah
 * diambil `page.tsx` dipangkas dulu sebelum dikirim ke klien, supaya payload
 * halaman tidak membawa proyek utuh dua kali) dan di KLIEN (respons dari
 * tombol Send).
 *
 * Pemangkasan selalu terlihat, tidak pernah diam-diam: string panjang diakhiri
 * "…", larik menyisakan beberapa butir pertama lalu baris "… N more", dan
 * objek/larik di kedalaman terlalu dalam ditulis `{…}` / `[…]`.
 */

export type PreviewNode =
  | { t: "str"; v: string; cut: boolean }
  | { t: "num"; v: number }
  | { t: "bool"; v: boolean }
  | { t: "null" }
  | { t: "arr"; items: PreviewNode[]; more: number }
  | { t: "obj"; entries: [string, PreviewNode][]; more: number }
  | { t: "deep"; kind: "arr" | "obj" };

export interface PreviewOptions {
  /** Butir larik yang ditulis sebelum "… N more". */
  maxItems: number;
  /** Kunci objek yang ditulis sebelum "… N more keys". */
  maxKeys: number;
  /** Panjang string maksimum (karakter) sebelum dipotong dengan "…". */
  maxString: number;
  /** Kedalaman maksimum; lebih dalam ditulis `{…}` / `[…]`. */
  maxDepth: number;
}

export const PREVIEW_DEFAULTS: PreviewOptions = {
  maxItems: 3,
  maxKeys: 24,
  maxString: 72,
  maxDepth: 5,
};

export function toPreview(
  value: unknown,
  options: PreviewOptions = PREVIEW_DEFAULTS,
  depth = 0,
): PreviewNode {
  if (value === null || value === undefined) return { t: "null" };
  if (typeof value === "string") {
    return value.length > options.maxString
      ? { t: "str", v: value.slice(0, options.maxString).trimEnd(), cut: true }
      : { t: "str", v: value, cut: false };
  }
  if (typeof value === "number") return { t: "num", v: value };
  if (typeof value === "boolean") return { t: "bool", v: value };

  if (Array.isArray(value)) {
    if (value.length > 0 && depth >= options.maxDepth) {
      return { t: "deep", kind: "arr" };
    }
    const shown = value.slice(0, options.maxItems);
    return {
      t: "arr",
      items: shown.map((item) => toPreview(item, options, depth + 1)),
      more: value.length - shown.length,
    };
  }

  if (typeof value === "object") {
    const all = Object.entries(value as Record<string, unknown>);
    if (all.length > 0 && depth >= options.maxDepth) {
      return { t: "deep", kind: "obj" };
    }
    const shown = all.slice(0, options.maxKeys);
    return {
      t: "obj",
      entries: shown.map(([k, v]) => [k, toPreview(v, options, depth + 1)]),
      more: all.length - shown.length,
    };
  }

  // bigint, fungsi, simbol: tidak pernah muncul dari JSON.parse.
  return { t: "str", v: String(value), cut: false };
}

/** Satu potongan teks berwarna di sebuah baris. */
export interface Token {
  kind: "key" | "str" | "num" | "lit" | "punct" | "more";
  text: string;
}

/** Satu baris JSON: kedalaman inden + potongan-potongannya. */
export interface Line {
  depth: number;
  tokens: Token[];
}

/**
 * Ubah pratinjau menjadi baris-baris berwarna, berformat seperti
 * `JSON.stringify(value, null, 2)` — ditambah penanda pemangkasan.
 */
export function previewLines(node: PreviewNode): Line[] {
  const lines: Line[] = [];
  write(node, 0, [], [], lines);
  return lines;
}

/**
 * @param prefix  token sebelum nilai di baris yang sama (kunci + ": ")
 * @param suffix  token sesudah nilai (koma pemisah)
 */
function write(
  node: PreviewNode,
  depth: number,
  prefix: Token[],
  suffix: Token[],
  out: Line[],
) {
  const punct = (text: string): Token => ({ kind: "punct", text });

  if (node.t === "arr" || node.t === "obj") {
    const [open, close] = node.t === "arr" ? ["[", "]"] : ["{", "}"];
    const count = node.t === "arr" ? node.items.length : node.entries.length;
    if (count === 0 && node.more === 0) {
      out.push({ depth, tokens: [...prefix, punct(open + close), ...suffix] });
      return;
    }
    out.push({ depth, tokens: [...prefix, punct(open)] });
    for (let i = 0; i < count; i++) {
      const last = i === count - 1 && node.more === 0;
      const comma = last ? [] : [punct(",")];
      if (node.t === "arr") {
        write(node.items[i], depth + 1, [], comma, out);
      } else {
        const [key, value] = node.entries[i];
        write(
          value,
          depth + 1,
          [{ kind: "key", text: JSON.stringify(key) }, punct(": ")],
          comma,
          out,
        );
      }
    }
    if (node.more > 0) {
      const what =
        node.t === "arr" ? "more" : node.more === 1 ? "more key" : "more keys";
      out.push({
        depth: depth + 1,
        tokens: [{ kind: "more", text: `… ${node.more} ${what}` }],
      });
    }
    out.push({ depth, tokens: [punct(close), ...suffix] });
    return;
  }

  out.push({ depth, tokens: [...prefix, scalar(node), ...suffix] });
}

function scalar(
  node: Exclude<PreviewNode, { t: "arr" } | { t: "obj" }>,
): Token {
  switch (node.t) {
    case "str": {
      // JSON.stringify untuk escape yang benar; "…" ditaruh di dalam kutip
      // supaya jelas bahwa yang terpotong adalah isinya.
      const quoted = JSON.stringify(node.v);
      return {
        kind: "str",
        text: node.cut ? `${quoted.slice(0, -1)}…"` : quoted,
      };
    }
    case "num":
      return { kind: "num", text: String(node.v) };
    case "bool":
      return { kind: "lit", text: String(node.v) };
    case "null":
      return { kind: "lit", text: "null" };
    case "deep":
      return { kind: "more", text: node.kind === "arr" ? "[…]" : "{…}" };
  }
}

/** Ukuran dalam byte (UTF-8) dari teks respons, untuk ditampilkan. */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  return `${(bytes / 1000).toFixed(1)} kB`;
}

/**
 * Ringkasan isi respons berenvelope `{ data, meta }`: "6 items",
 * "6 of 12 items", atau "1 object". `null` bila bentuknya lain.
 */
export function describeItems(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const { data, meta } = json as { data?: unknown; meta?: { total?: unknown } };
  if (Array.isArray(data)) {
    const n = data.length;
    const total = typeof meta?.total === "number" ? meta.total : null;
    const noun = (total ?? n) === 1 ? "item" : "items";
    return total !== null && total > n
      ? `${n} of ${total} ${noun}`
      : `${n} ${noun}`;
  }
  if (data && typeof data === "object") return "1 object";
  return null;
}

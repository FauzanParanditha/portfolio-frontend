import { describe, expect, it } from "vitest";

import { previewLines, toPreview } from "./jsonPreview";

/** Baris pratinjau sebagai teks biasa dengan inden dua spasi. */
const teks = (value: unknown, opts?: Parameters<typeof toPreview>[1]) =>
  previewLines(toPreview(value, opts))
    .map((l) => "  ".repeat(l.depth) + l.tokens.map((t) => t.text).join(""))
    .join("\n");

describe("jsonPreview", () => {
  it("tanpa pemangkasan, sama dengan JSON.stringify berinden 2", () => {
    const v = { a: 1, b: [true, null, "x"], c: {}, d: [] };
    expect(teks(v)).toBe(JSON.stringify(v, null, 2));
  });

  it("larik panjang: beberapa butir pertama lalu '… N more'", () => {
    expect(teks({ data: [1, 2, 3, 4, 5] })).toBe(
      [
        "{",
        '  "data": [',
        "    1,",
        "    2,",
        "    3,",
        "    … 2 more",
        "  ]",
        "}",
      ].join("\n"),
    );
  });

  it("string panjang dipotong dengan '…' di dalam kutip", () => {
    const out = teks("a".repeat(100), {
      maxItems: 3,
      maxKeys: 24,
      maxString: 10,
      maxDepth: 5,
    });
    expect(out).toBe(`"${"a".repeat(10)}…"`);
  });

  it("terlalu dalam ditulis {…} / […]", () => {
    const v = { a: { b: { c: [1] } } };
    expect(
      teks(v, { maxItems: 3, maxKeys: 24, maxString: 72, maxDepth: 3 }),
    ).toContain('"c": […]');
  });
});

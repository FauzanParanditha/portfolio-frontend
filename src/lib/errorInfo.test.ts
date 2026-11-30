import { describe, expect, it } from "vitest";
import { describeError } from "./errorInfo";

describe("describeError", () => {
  it("mengambil pesan dan digest dari Error", () => {
    const error = Object.assign(new Error("  Too many re-renders.  "), {
      digest: "1234567890",
    });
    expect(describeError(error)).toEqual({
      message: "Too many re-renders.",
      digest: "1234567890",
    });
  });

  it("nilai yang dilempar tidak dijamin Error", () => {
    expect(describeError("rusak")).toEqual({ message: "rusak", digest: null });
    expect(describeError({ digest: "abc" })).toEqual({
      message: null,
      digest: "abc",
    });
    // Objek biasa ber-`message` (mis. dilempar pustaka) tetap terbaca.
    expect(describeError({ message: "gagal memuat" }).message).toBe(
      "gagal memuat",
    );
    expect(describeError({ message: 7 }).message).toBeNull();
    for (const v of [null, undefined, 42, {}, new Error("")]) {
      expect(describeError(v)).toEqual({ message: null, digest: null });
    }
    // digest yang bukan teks diabaikan
    expect(describeError({ digest: 7 }).digest).toBeNull();
  });

  it("memotong pesan yang sangat panjang", () => {
    const { message } = describeError(new Error("x".repeat(1000)));
    expect(message).toHaveLength(301);
    expect(message?.endsWith("…")).toBe(true);
  });
});

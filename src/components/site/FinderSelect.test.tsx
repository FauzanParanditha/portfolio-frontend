import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { FinderSelect } from "@/components/site/FinderSelect";

const OPTIONS = [
  { value: "", label: "anything" },
  { value: "Go", label: "Go" },
  { value: "Next.js", label: "Next.js" },
  { value: "Redis", label: "Redis" },
  { value: "React", label: "React" },
];

function Harness({ onChange = vi.fn() }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <div className="site">
      <FinderSelect
        id="tech"
        label="Technology"
        value={value}
        options={OPTIONS}
        onChange={(v) => {
          setValue(v);
          onChange(v);
        }}
      >
        <span>{value || "anything"}</span>
      </FinderSelect>
    </div>
  );
}

const pemicu = () => screen.getByRole("combobox", { name: "Technology" });

describe("FinderSelect", () => {
  it("pola select-only combobox: tertutup bawaan, Enter membuka dengan opsi terpilih aktif", () => {
    render(<Harness />);
    const btn = pemicu();
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(btn).toHaveAttribute("aria-haspopup", "listbox");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.keyDown(btn, { key: "Enter" });
    expect(btn).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("listbox", { name: "Technology" });
    expect(within(list).getAllByRole("option")).toHaveLength(5);
    expect(btn.getAttribute("aria-activedescendant")).toBe("tech-opt-0");
    expect(
      within(list).getByRole("option", { name: "anything" }),
    ).toHaveAttribute("aria-selected", "true");
  });

  it("panah/Home/End berpindah, Enter memilih dan menutup, fokus tetap di pemicu", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const btn = pemicu();
    btn.focus();
    fireEvent.keyDown(btn, { key: "ArrowDown" }); // buka
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    expect(btn.getAttribute("aria-activedescendant")).toBe("tech-opt-2");
    fireEvent.keyDown(btn, { key: "End" });
    expect(btn.getAttribute("aria-activedescendant")).toBe("tech-opt-4");
    fireEvent.keyDown(btn, { key: "Home" });
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    fireEvent.keyDown(btn, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("Go");
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(btn).toHaveAttribute("data-value", "Go");
    expect(document.activeElement).toBe(btn);
  });

  it("Esc menutup tanpa mengubah pilihan", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const btn = pemicu();
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    fireEvent.keyDown(btn, { key: "Escape" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ketik-cari: huruf melompat ke opsi berawalan itu, huruf berulang memutar", () => {
    render(<Harness />);
    const btn = pemicu();
    fireEvent.keyDown(btn, { key: "r" }); // membuka di "Redis"
    expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(btn.getAttribute("aria-activedescendant")).toBe("tech-opt-3");
    act(() => {
      vi.spyOn(Date, "now").mockReturnValue(Date.now() + 1000);
    });
    fireEvent.keyDown(btn, { key: "r" }); // berikutnya: "React"
    expect(btn.getAttribute("aria-activedescendant")).toBe("tech-opt-4");
    vi.restoreAllMocks();
  });

  it("klik opsi memilih; klik di luar menutup", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(pemicu());
    fireEvent.click(screen.getByRole("option", { name: "Redis" }));
    expect(onChange).toHaveBeenCalledWith("Redis");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.click(pemicu());
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("daftar dirender lewat portal ke dalam .site (lolos dari overflow kartu)", () => {
    render(<Harness />);
    fireEvent.click(pemicu());
    const list = screen.getByRole("listbox");
    expect(list.closest(".site")).not.toBeNull();
    expect(list.style.position).toBe("fixed");
  });
});

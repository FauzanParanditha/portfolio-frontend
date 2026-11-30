import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push }),
  usePathname: () => "/admin/projects",
}));

const mockAuth = vi.fn();
vi.mock("@/context/AdminAuthContext", () => ({
  useAdminAuth: () => mockAuth(),
}));

import AdminLayout from "@/app/admin/layout";

const admin = {
  id: "u1",
  name: "Fauzan",
  email: "admin@example.com",
  role: "admin" as const,
};
const auth = (o: Record<string, unknown>) => ({
  user: null,
  loading: false,
  isAuthenticated: false,
  unreachable: false,
  retry: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  ...o,
});

describe("AdminLayout", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/admin/projects?page=2");
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  // Bug yang diperbaiki: pengalihan dulu terjadi begitu `user` kosong, padahal
  // ia selalu kosong selama /me masih berjalan. Memuat ulang /admin/projects
  // lalu melempar ke login → kembali ke /admin, dan halaman yang dibuka hilang.
  it("selama sesi masih dicek: tidak mengalihkan, dan belum menampilkan isi", () => {
    mockAuth.mockReturnValue(auth({ loading: true }));
    render(
      <AdminLayout>
        <p>isi admin</p>
      </AdminLayout>,
    );

    expect(replace).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByText("isi admin")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });

  it("tanpa sesi: ke halaman login sambil membawa alamat asal (path + query)", () => {
    mockAuth.mockReturnValue(auth({}));
    render(
      <AdminLayout>
        <p>isi admin</p>
      </AdminLayout>,
    );

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(
      "/auth/login?redirect=%2Fadmin%2Fprojects%3Fpage%3D2",
    );
    expect(screen.queryByText("isi admin")).not.toBeInTheDocument();
  });

  // Cookie masih ada tetapi /me tidak terjawab (backend mati, timeout, 5xx):
  // mengalihkan ke login hanya membuat gerbang proxy memantulkan kembali ke
  // /admin, dan yang terlihat halaman hitam kosong tanpa pesan.
  it("server tidak terjangkau: pesan dan coba lagi, TANPA pengalihan", async () => {
    const retry = vi.fn();
    mockAuth.mockReturnValue(auth({ unreachable: true, retry }));
    render(
      <AdminLayout>
        <p>isi admin</p>
      </AdminLayout>,
    );

    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText("isi admin")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Can't reach the server",
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("dengan sesi: menampilkan isi di dalam kerangka, tanpa pengalihan", () => {
    mockAuth.mockReturnValue(auth({ user: admin, isAuthenticated: true }));
    render(
      <AdminLayout>
        <p>isi admin</p>
      </AdminLayout>,
    );

    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole("main")).toHaveTextContent("isi admin");
    expect(
      screen.getByRole("navigation", { name: "Admin" }),
    ).toBeInTheDocument();
    // Konteks lokasi di bilah atas mengikuti halaman yang dibuka.
    expect(screen.getByRole("banner")).toHaveTextContent("Projects");
  });
});

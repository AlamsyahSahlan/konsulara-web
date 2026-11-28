// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { AdminDashboard } from "@/features/admin/admin-dashboard";
import { AccountPage } from "@/features/platform/account-page";
import { AuthProvider } from "@/features/platform/auth-context";
import { ForgotPasswordForm, LoginForm, RegisterForm } from "@/features/platform/auth-forms";
import { ChatRoom, ConversationList } from "@/features/platform/chat-room";
import { InvoicePage } from "@/features/platform/invoice-page";
import { NotificationList } from "@/features/platform/notification-list";
import { RequireAuth, safeNext } from "@/features/platform/require-auth";
import { ConsultantDirectory } from "@/features/sinara/consultant-directory";
import { RemoteProfile } from "@/features/sinara/remote-profile";
import { CONSULTANTS } from "@/features/sinara/consultants";
import { withDialogSupport } from "./dialog-fixture";

withDialogSupport();

const nav = vi.hoisted(() => ({ search: new URLSearchParams(), push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => nav.search,
}));
vi.mock("next/link", () => ({ default: ({ onNavigate, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { onNavigate?: () => void }) => <a {...props} onClick={() => onNavigate?.()} /> }));

type Handler = (body: unknown) => unknown;
const api = vi.hoisted(() => ({ routes: new Map<string, unknown>(), calls: [] as { key: string; body: unknown; url: string }[] }));
const respond = (key: string, handler: Handler) => api.routes.set(key, handler);
const USER = { id: "u1", email: "budi@contoh.test", name: "Budi Contoh", phone: null, role: "pebisnis", createdAt: "2026-10-01T00:00:00.000Z" };
const signIn = (user: Record<string, unknown> = USER) => respond("GET /api/auth/me", () => ({ user, unread: 0 }));
const failure = (status: number, message: string) => Response.json({ error: { code: "INVALID_INPUT", message } }, { status });
const wrap = (node: React.ReactNode) => <AuthProvider>{node}</AuthProvider>;
const callsTo = (key: string) => api.calls.filter((call) => call.key === key);

beforeEach(() => {
  api.routes.clear();
  api.calls.length = 0;
  nav.search = new URLSearchParams();
  nav.push.mockClear();
  nav.replace.mockClear();
  respond("GET /api/auth/me", () => ({ user: null, unread: 0 }));
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    api.calls.push({ key, body, url: String(input) });
    const handler = api.routes.get(key) as Handler | undefined;
    if (!handler) return Response.json({ error: { code: "NOT_FOUND", message: `Tidak ada pengendali untuk ${key}` } }, { status: 404 });
    const result = handler(body);
    return result instanceof Response ? result : Response.json(result);
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("safeNext", () => {
  it("hanya menerima jalur internal", () => {
    expect(safeNext("/janji")).toBe("/janji");
    expect(safeNext("//jahat.example")).toBe("/");
    expect(safeNext("https://jahat.example")).toBe("/");
    expect(safeNext("/\\jahat")).toBe("/");
    expect(safeNext(null, "/x")).toBe("/x");
  });
});

describe("masuk dan daftar", () => {
  it("masuk gagal menampilkan galat, lalu berhasil dan diarahkan ke tujuan next", async () => {
    nav.search = new URLSearchParams("next=/janji");
    let attempts = 0;
    respond("POST /api/auth/login", () => (++attempts === 1 ? failure(401, "Email atau kata sandi salah.") : { user: USER }));
    render(wrap(<LoginForm />));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "budi@contoh.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "salah" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    expect((await screen.findByRole("alert")).textContent).toContain("salah");
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "KataSandi12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/janji"));
    expect(callsTo("POST /api/auth/login").at(-1)?.body).toEqual({ email: "budi@contoh.test", password: "KataSandi12345" });
    expect(screen.getByRole("link", { name: "Pulihkan kata sandi di sini" }).getAttribute("href")).toBe("/lupa-sandi");
  });

  it("formulir lupa kata sandi meminta kode 6 angka lalu menyimpan kata sandi baru", async () => {
    respond("POST /api/auth/forgot-password", () => ({ ok: true, expiresMinutes: 15, simulatedCode: "654321" }));
    respond("POST /api/auth/reset-password", () => ({ ok: true }));
    render(wrap(<ForgotPasswordForm />));
    fireEvent.change(screen.getByLabelText("Email akunmu"), { target: { value: "budi@contoh.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim Kode Pemulihan" }));
    expect(await screen.findByText(/Kode simulasi: 654321/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Kode pemulihan (6 angka)"), { target: { value: "654321" } });
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "SandiBaru98765" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Kata Sandi Baru" }));
    expect(await screen.findByText("Kata sandi berhasil diperbarui")).toBeTruthy();
  });

  it("tautan next dari luar situs diabaikan dan diarahkan ke halaman peran bawaan", async () => {
    nav.search = new URLSearchParams("next=//jahat.example");
    respond("POST /api/auth/login", () => ({ user: USER }));
    render(wrap(<LoginForm />));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "budi@contoh.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "KataSandi12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/konsultan"));
  });

  it("konsultan yang masuk tanpa tujuan diarahkan ke portal konsultan", async () => {
    respond("POST /api/auth/login", () => ({ user: { ...USER, role: "konsultan" } }));
    render(wrap(<LoginForm />));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sari@konsulara.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "KonsultanPass123" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/portal-konsultan"));
  });

  it("admin yang masuk tanpa tujuan diarahkan ke dashboard admin", async () => {
    respond("POST /api/auth/login", () => ({ user: { ...USER, role: "admin" } }));
    render(wrap(<LoginForm />));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@konsulara.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "AdminPass12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/admin"));
  });

  it("pengguna yang sudah masuk dialihkan dari halaman masuk sesuai perannya", async () => {
    signIn();
    render(wrap(<LoginForm />));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/konsultan"));
  });

  it("admin yang sudah masuk dialihkan ke dashboard admin, bukan ke beranda", async () => {
    signIn({ ...USER, role: "admin" });
    render(wrap(<LoginForm />));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/admin"));
    expect(nav.replace).not.toHaveBeenCalledWith("/");
  });

  it("daftar sebagai konsultan mengirim peran dan menuju portal", async () => {
    nav.search = new URLSearchParams("peran=konsultan");
    respond("POST /api/auth/register", () => ({ user: { ...USER, role: "konsultan" } }));
    render(wrap(<RegisterForm />));
    expect((screen.getByRole("radio", { name: /Konsultan/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.change(screen.getByLabelText("Nama lengkap"), { target: { value: "Sari Dewi" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sari@contoh.test" } });
    fireEvent.change(screen.getByLabelText(/Nomor HP/), { target: { value: "081234567890" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "KataSandi12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Daftar" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/portal-konsultan"));
    expect(callsTo("POST /api/auth/register")[0].body).toEqual({ name: "Sari Dewi", email: "sari@contoh.test", phone: "081234567890", password: "KataSandi12345", role: "konsultan" });
  });

  it("galat kata sandi lemah ditampilkan", async () => {
    respond("POST /api/auth/register", () => failure(422, "Kata sandi minimal 10 karakter."));
    render(wrap(<RegisterForm />));
    fireEvent.change(screen.getByLabelText("Nama lengkap"), { target: { value: "Budi" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "budi@contoh.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), { target: { value: "pendek" } });
    fireEvent.click(screen.getByRole("button", { name: "Daftar" }));
    expect((await screen.findByRole("alert")).textContent).toContain("minimal 10");
    expect(callsTo("POST /api/auth/register")[0].body).not.toHaveProperty("phone");
  });

  it("tombol tampilkan sandi memperlihatkan dan menyembunyikan isi kata sandi", () => {
    render(wrap(<RegisterForm />));
    const input = screen.getByLabelText("Kata sandi") as HTMLInputElement;
    expect(input.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan sandi" }));
    expect(input.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan sandi" }));
    expect(input.type).toBe("password");
  });
});

describe("RequireAuth", () => {
  it("tamu diminta masuk, peran salah dijelaskan, peran benar melihat isi", async () => {
    const guest = render(wrap(<RequireAuth next="/akun"><p>Rahasia</p></RequireAuth>));
    expect(await screen.findByRole("link", { name: "Masuk" })).toBeTruthy();
    expect(screen.queryByText("Rahasia")).toBeNull();
    guest.unmount();
    signIn();
    const wrong = render(wrap(<RequireAuth next="/admin" roles={["admin"]}><p>Rahasia</p></RequireAuth>));
    expect(await screen.findByText(/Halaman ini tidak tersedia untuk perannya akunmu/)).toBeTruthy();
    wrong.unmount();
    render(wrap(<RequireAuth next="/akun" roles={["pebisnis"]}><p>Rahasia</p></RequireAuth>));
    expect(await screen.findByText("Rahasia")).toBeTruthy();
  });
});

describe("akun", () => {
  it("memperbarui profil, mengganti kata sandi, dan menghapus akun dengan konfirmasi kata sandi", async () => {
    signIn();
    respond("PATCH /api/auth/account", (body) => ({ user: { ...USER, ...(body as object) } }));
    respond("POST /api/auth/password", () => ({ ok: true }));
    respond("DELETE /api/auth/account", (body) => ((body as { password: string }).password === "benar" ? { ok: true } : failure(401, "Kata sandi salah.")));
    render(wrap(<AccountPage />));
    const name = (await screen.findByLabelText("Nama")) as HTMLInputElement;
    fireEvent.change(name, { target: { value: "Budi Baru" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan profil" }));
    expect(await screen.findByText("Profil disimpan.")).toBeTruthy();
    expect(callsTo("PATCH /api/auth/account")[0].body).toEqual({ name: "Budi Baru" });

    fireEvent.change(screen.getByLabelText("Kata sandi saat ini"), { target: { value: "KataSandi12345" } });
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "KataSandiBaru99" } });
    fireEvent.click(screen.getByRole("button", { name: "Ganti kata sandi" }));
    expect(await screen.findByText(/Kata sandi diganti/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hapus akun..." }));
    fireEvent.change(screen.getByLabelText(/Masukkan kata sandi untuk konfirmasi/), { target: { value: "salah" } });
    fireEvent.click(screen.getByRole("button", { name: "Ya, hapus akunku" }));
    expect((await screen.findByText("Kata sandi salah.")).textContent).toBeTruthy();
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Masukkan kata sandi untuk konfirmasi/), { target: { value: "benar" } });
    fireEvent.click(screen.getByRole("button", { name: "Ya, hapus akunku" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/"));
  });
});

describe("notifikasi", () => {
  it("menampilkan notifikasi dalam aplikasi dan menandainya dibaca", async () => {
    signIn();
    let readAt: string | null = null;
    respond("GET /api/notifications", () => ({
      notifications: [
        { id: "n1", channel: "inapp", event: "booking.confirm", title: "Sesi dikonfirmasi", body: "Konsultan menerima sesimu.", link: "/janji", status: "terkirim", createdAt: "2026-10-27T01:00:00.000Z", readAt },
        { id: "n2", channel: "email", event: "booking.confirm", title: "Email tercatat", body: "x", link: null, status: "dicatat", createdAt: "2026-10-27T01:00:00.000Z", readAt: null },
      ],
      unread: readAt ? 0 : 1,
    }));
    respond("POST /api/notifications", () => { readAt = "2026-10-27T02:00:00.000Z"; return { unread: 0 }; });
    render(wrap(<NotificationList />));
    expect(await screen.findByText("Sesi dikonfirmasi")).toBeTruthy();
    expect(screen.queryByText("Email tercatat")).toBeNull();
    expect(screen.getByText("1 belum dibaca")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tandai semua dibaca" }));
    expect(await screen.findByText("0 belum dibaca")).toBeTruthy();
    expect(callsTo("POST /api/notifications")[0].body).toEqual({ id: "all" });
  });

  it("daftar kosong menampilkan keadaan kosong", async () => {
    respond("GET /api/notifications", () => ({ notifications: [], unread: 0 }));
    render(wrap(<NotificationList />));
    expect(await screen.findByText("Belum ada notifikasi")).toBeTruthy();
  });
});

describe("invoice dan pembayaran simulasi", () => {
  const invoice = (overrides: Record<string, unknown> = {}) => ({
    id: "inv-1", number: "INV-20261027-0001", kind: "booking", refId: "b1", description: "Konsultasi Chat dengan Rina", amountIdr: 150000, status: "belum_dibayar", method: null,
    methodLabel: null, gatewayReference: null, simulated: true, createdAt: "2026-10-27T01:00:00.000Z", expiresAt: new Date(Date.now() + 25 * 60000).toISOString(), paidAt: null, refundedAt: null, ...overrides,
  });

  it("memilih metode, melihat instruksi bertanda SIMULASI, lalu menandai dibayar", async () => {
    let current = invoice();
    respond("GET /api/invoices/inv-1", () => ({ invoice: current }));
    respond("POST /api/invoices/inv-1/pay", (body) => {
      current = invoice({ method: (body as { method: string }).method });
      return { invoice: current, instructions: { method: "transfer", reference: "SIM-1234567890", amountIdr: 150000, expiresAt: current.expiresAt, simulated: true, steps: ["Ini SIMULASI. Nomor virtual account tidak nyata."] } };
    });
    respond("POST /api/invoices/inv-1/simulate-paid", () => { current = invoice({ status: "dibayar", method: "transfer", methodLabel: "Transfer bank (virtual account)", paidAt: "2026-10-27T02:00:00.000Z" }); return { invoice: current }; });
    render(<InvoicePage id="inv-1" />);
    expect(await screen.findByRole("heading", { name: "Invoice INV-20261027-0001" })).toBeTruthy();
    expect(screen.getByText(/Rp\s?150\.000/)).toBeTruthy();
    expect(screen.getByText("Pembayaran di Konsulara masih simulasi")).toBeTruthy();
    expect(await screen.findByText(/sisa sekitar/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /Transfer bank/ }));
    fireEvent.click(screen.getByRole("button", { name: /Lanjut dengan Transfer bank/ }));
    expect(await screen.findByText("Instruksi pembayaran (SIMULASI)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tandai sudah dibayar (simulasi)" }));
    expect(await screen.findByText("Pembayaran tercatat. Sesi terkonfirmasi & Ruang Chat terbuka.")).toBeTruthy();
    expect(screen.getByText("Dibayar (simulasi)")).toBeTruthy();
    expect(screen.queryByText("Pilih metode pembayaran")).toBeNull();
    expect(screen.getByRole("link", { name: "Ke Janji Saya" }).getAttribute("href")).toBe("/janji");
  });

  it("invoice kedaluwarsa tidak dapat dibayar, dan galat akses ditampilkan", async () => {
    respond("GET /api/invoices/inv-1", () => ({ invoice: invoice({ status: "kedaluwarsa" }) }));
    const expired = render(<InvoicePage id="inv-1" />);
    expect(await screen.findByText("Kedaluwarsa")).toBeTruthy();
    expect(screen.queryByText("Pilih metode pembayaran")).toBeNull();
    expired.unmount();
    respond("GET /api/invoices/inv-2", () => failure(403, "Kamu tidak berhak mengakses data ini."));
    render(<InvoicePage id="inv-2" />);
    expect((await screen.findByRole("alert")).textContent).toContain("tidak berhak");
  });
});

describe("ruang chat", () => {
  const conversation = { id: "c1", bookingId: "b1", status: "open", viewerRole: "user", otherName: "Rina Kusuma", consultantName: "Rina Kusuma", date: "2026-10-28", time: "09:00", channel: "chat", unread: 2, lastText: "Halo", lastAt: "2026-10-27T01:00:00.000Z" };

  it("daftar percakapan menampilkan jumlah pesan baru dan tautan ruang", async () => {
    respond("GET /api/conversations", () => ({ conversations: [conversation] }));
    render(<ConversationList />);
    expect(await screen.findByText("2 baru")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Rina Kusuma/ }).getAttribute("href")).toBe("/konsultasi/c1");
  });

  it("memuat pesan, mengirim pesan baru, melaporkan pesan lawan bicara, dan menutup form saat percakapan ditutup", async () => {
    const messages = [{ id: 1, senderRole: "consultant", senderName: "Rina Kusuma", text: "Selamat pagi, silakan ceritakan.", createdAt: "2026-10-27T01:00:00.000Z", mine: false }];
    let status = "open";
    respond("GET /api/conversations/c1", () => ({ conversation }));
    respond("GET /api/conversations/c1/messages", () => ({ messages: [...messages], status }));
    respond("POST /api/conversations/c1/messages", (body) => {
      messages.push({ id: 2, senderRole: "user", senderName: "Budi", text: (body as { text: string }).text, createdAt: "2026-10-27T01:05:00.000Z", mine: true });
      return { message: messages[1] };
    });
    respond("POST /api/reports", () => ({ id: "r1" }));
    Element.prototype.scrollIntoView = vi.fn();
    render(<ChatRoom id="c1" />);
    expect(await screen.findByText("Selamat pagi, silakan ceritakan.")).toBeTruthy();
    expect(screen.getByText(/Jangan bagikan kata sandi/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Tulis pesan"), { target: { value: "Omzet turun dua bulan terakhir." } });
    fireEvent.click(screen.getByRole("button", { name: /Kirim/ }));
    expect(await screen.findByText("Omzet turun dua bulan terakhir.")).toBeTruthy();
    expect(callsTo("POST /api/conversations/c1/messages")[0].body).toEqual({ text: "Omzet turun dua bulan terakhir." });
    expect(callsTo("GET /api/conversations/c1/messages").at(-1)?.url).toContain("after=1");

    fireEvent.click(screen.getByRole("button", { name: /Laporkan/ }));
    fireEvent.change(screen.getByLabelText("Alasan laporan"), { target: { value: "Meminta bayar di luar platform." } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim laporan" }));
    expect(await screen.findByText("Laporan terkirim. Admin akan meninjaunya.")).toBeTruthy();
    expect(callsTo("POST /api/reports")[0].body).toEqual({ targetType: "message", targetId: "1", reason: "Meminta bayar di luar platform." });
    status = "closed";
  });

  it("percakapan ditutup menyembunyikan form kirim", async () => {
    respond("GET /api/conversations/c1", () => ({ conversation: { ...conversation, status: "closed" } }));
    respond("GET /api/conversations/c1/messages", () => ({ messages: [], status: "closed" }));
    Element.prototype.scrollIntoView = vi.fn();
    render(<ChatRoom id="c1" />);
    expect(await screen.findByText("Percakapan ini sudah ditutup")).toBeTruthy();
    expect(screen.queryByLabelText("Tulis pesan")).toBeNull();
  });

  it("operator diberi tahu bahwa ia membalas atas nama profil contoh", async () => {
    respond("GET /api/conversations/c1", () => ({ conversation: { ...conversation, viewerRole: "operator", otherName: "Budi" } }));
    respond("GET /api/conversations/c1/messages", () => ({ messages: [], status: "open" }));
    Element.prototype.scrollIntoView = vi.fn();
    render(<ChatRoom id="c1" />);
    expect(await screen.findByText(/Kamu membalas sebagai Operator Konsulara untuk Rina Kusuma/)).toBeTruthy();
  });
});

describe("direktori dan profil konsultan sungguhan", () => {
  const real = {
    id: "k-1", name: "Sari Dewi", title: "Konsultan Keuangan", categories: ["keuangan"], experienceYears: 6, rating: 0, reviews: 0, priceIdr: 150000, city: "Bandung", online: true, inPerson: false,
    real: true, photoUrl: "/api/consultants/k-1/photo", bio: "Mendampingi usaha kecil.", expertise: ["Arus kas"], days: [1], slots: ["09:00"],
  };

  it("menggabungkan konsultan terverifikasi dengan profil contoh dan menandainya", async () => {
    respond("GET /api/consultants", () => ({ consultants: [real, ...CONSULTANTS] }));
    render(<ConsultantDirectory />);
    expect(await screen.findByText("Terverifikasi")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("11 konsultan");
    expect(screen.getByText("Belum ada ulasan")).toBeTruthy();
    expect(document.querySelector('img[src="/api/consultants/k-1/photo"]')).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sari Dewi" }).getAttribute("href")).toBe("/konsultan/k-1");
  });

  it("server tidak terjangkau: tampil galat tanpa memunculkan kembali profil contoh", async () => {
    respond("GET /api/consultants", () => failure(500, "Gagal."));
    render(<ConsultantDirectory />);
    expect((await screen.findByRole("alert")).textContent).toContain("Gagal.");
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });

  it("profil konsultan sungguhan dimuat dari server dengan ulasan, dan id tidak dikenal 404", async () => {
    signIn();
    respond("GET /api/consultants/k-1", () => ({ consultant: { ...real, rating: 4.5, reviews: 2 }, bookable: true }));
    respond("GET /api/consultants/k-1/reviews", () => ({ reviews: [{ id: "r1", rating: 5, text: "Sangat membantu menata arus kas.", name: "Budi", createdAt: "2026-10-27T01:00:00.000Z" }] }));
    respond("GET /api/consultants/k-1/availability", () => ({ taken: [] }));
    const profile = render(wrap(<RemoteProfile id="k-1" />));
    expect(await screen.findByRole("heading", { level: 1, name: "Sari Dewi" })).toBeTruthy();
    expect(screen.getByText("Konsultan terverifikasi")).toBeTruthy();
    expect(await screen.findByText("Sangat membantu menata arus kas.")).toBeTruthy();
    expect(screen.getByText(/4\.5 \(2 ulasan\)/)).toBeTruthy();
    profile.unmount();
    respond("GET /api/consultants/k-9", () => failure(404, "Konsultan tidak ditemukan."));
    render(wrap(<RemoteProfile id="k-9" />));
    expect(await screen.findByText("Konsultan tidak ditemukan")).toBeTruthy();
  });
});

describe("dashboard admin", () => {
  const consultant = {
    id: "k-1", name: "Sari Dewi", title: "Konsultan Keuangan", status: "pending", categories: ["keuangan"], experienceYears: 6, priceIdr: 150000, city: "Bandung", bio: "Bio singkat konsultan.",
    credentialsNote: "Praktisi keuangan sembilan tahun.", profileUrl: null, rejectionReason: null, createdAt: "2026-10-27T01:00:00.000Z", updatedAt: "2026-10-27T01:00:00.000Z",
    ownerPhone: "081234567890", photoUrl: "/api/consultants/k-1/photo",
    legalName: "Sari Dewi", identityNumberMasked: "3273********0001",
    bankName: "BCA", bankAccountNumberMasked: "12****7890", bankAccountHolder: "Sari Dewi", hasBankAccount: true,
    documents: [
      { id: "d1", kind: "ktp", label: "KTP", mime: "image/png", sizeBytes: 120, createdAt: "2026-10-27T01:00:00.000Z" },
      { id: "d2", kind: "cv", label: "CV Sari Dewi", mime: "application/pdf", sizeBytes: 240, createdAt: "2026-10-27T01:00:00.000Z" },
      { id: "d3", kind: "sertifikat", label: "Sertifikat Akuntansi", mime: "application/pdf", sizeBytes: 180, createdAt: "2026-10-27T01:00:00.000Z" },
    ],
  };

  it("menyetujui konsultan dan menolak laporan dengan keputusan tercatat", async () => {
    signIn({ ...USER, role: "admin" });
    let status = "pending";
    respond("GET /api/admin/overview", () => ({ overview: { users: { pebisnis: 2, konsultan: 1 }, consultants: { pending: 1, verified: 0 }, bookings: { total: 3, aktif: 1, selesai: 1 }, orders: { total: 0 }, invoices: { dibayar: 2, nilaiDibayarIdr: 300000 }, openReports: 1, questions: 4, outbox: 5 } }));
    respond("GET /api/admin/consultants", () => ({ consultants: [{ ...consultant, status }] }));
    respond("POST /api/admin/consultants/k-1", (body) => {
      if ((body as { action: string }).action === "reject" && !(body as { reason?: string }).reason) return failure(422, "Tulis alasan agar konsultan tahu apa yang perlu diperbaiki.");
      status = "verified";
      return { consultant: { ...consultant, status } };
    });
    let reportStatus = "open";
    respond("GET /api/admin/reports", () => ({ reports: [{ id: "r1", targetType: "question", targetId: "q1", reason: "Berisi iklan.", status: reportStatus, resolution: null, reporterEmail: "a@contoh.test", createdAt: "2026-10-27T01:00:00.000Z", resolvedAt: null, excerpt: "Jual obat murah" }] }));
    respond("POST /api/admin/reports/r1", () => { reportStatus = "dismissed"; return { report: {} }; });
    respond("GET /api/admin/articles", () => ({ articles: [] }));
    respond("GET /api/admin/users", () => ({ users: [] }));
    respond("GET /api/admin/outbox", () => ({ outbox: [], providers: { email: false, whatsapp: false } }));
    respond("GET /api/admin/audit", () => ({ audit: [] }));
    respond("GET /api/admin/consultants/demo", () => ({ enabled: true, consultants: [] }));
    respond("GET /api/admin/services", () => ({ services: [] }));
    respond("GET /api/admin/transactions", () => ({ bookings: [], orders: [] }));
    render(<AdminDashboard />);

    expect(await screen.findByText("Konsultan menunggu verifikasi")).toBeTruthy();
    expect(screen.getAllByText("Perlu ditinjau")).toHaveLength(2);
    fireEvent.click(screen.getByRole("tab", { name: "Kelola konsultan" }));
    expect(await screen.findByText("Kredensial (hanya admin)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Minta perbaikan" }));
    const dialog = within(screen.getByRole("dialog"));
    expect((dialog.getByRole("button", { name: "Minta perbaikan" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(dialog.getByRole("button", { name: "Batal" }));
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    expect((await screen.findAllByText("Terverifikasi")).length).toBeGreaterThan(0);

    expect(screen.getByRole("button", { name: "Arsipkan" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Hapus permanen" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Laporan" }));
    expect(await screen.findByText("Jual obat murah")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tolak laporan" }));
    fireEvent.change(screen.getByLabelText("Alasan tindakan"), { target: { value: "Konten telah ditinjau dan tidak melanggar aturan." } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan keputusan" }));
    expect(await screen.findByText("Ditolak")).toBeTruthy();
    expect(callsTo("POST /api/admin/reports/r1")[0].body).toEqual({ action: "dismiss", note: "Konten telah ditinjau dan tidak melanggar aturan." });
    fireEvent.click(screen.getByRole("tab", { name: "Antrean pesan" }));
    expect(await screen.findByText(/Belum ada penyedia email atau WhatsApp yang terhubung/)).toBeTruthy();
  });
});

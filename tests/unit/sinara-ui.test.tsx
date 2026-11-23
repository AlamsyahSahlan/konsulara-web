// @vitest-environment jsdom
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { PublicShell } from "@/components/layout/public-shell";
import { AuthProvider } from "@/features/platform/auth-context";
import { BookingPanel } from "@/features/sinara/booking-panel";
import { addToCart, clearCart, getCartLines } from "@/features/sinara/cart";
import { ChatView } from "@/features/sinara/chat-view";
import { ConsultantDirectory } from "@/features/sinara/consultant-directory";
import { ConsultantPortal } from "@/features/sinara/consultant-portal";
import { CONSULTANTS, findConsultant } from "@/features/sinara/consultants";
import { MyBookings } from "@/features/sinara/my-bookings";
import { ProblemChecker } from "@/features/sinara/problem-checker";

const route = vi.hoisted(() => ({ pathname: "/" }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: router.push, replace: router.replace }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ onNavigate, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { onNavigate?: () => void }) =>
    <a {...props} onClick={() => onNavigate?.()} />,
}));

// API tiruan: kunci "METODE /path" (tanpa query) ke pengendali yang menerima body JSON.
type Handler = (body: unknown) => unknown;
const api = vi.hoisted(() => ({ routes: new Map<string, unknown>(), calls: [] as { key: string; body: unknown }[] }));
const respond = (key: string, handler: Handler) => api.routes.set(key, handler);
const USER = { id: "u1", email: "budi@contoh.test", name: "Budi Contoh", phone: null, role: "pebisnis", createdAt: "2026-10-01T00:00:00.000Z" };
const signIn = (user: Record<string, unknown> = USER) => respond("GET /api/auth/me", () => ({ user, unread: 0 }));
const failure = (status: number, message: string) => Response.json({ error: { code: "INVALID_INPUT", message } }, { status });
const wrap = (node: React.ReactNode) => <AuthProvider>{node}</AuthProvider>;

const rina = findConsultant("rina-kusuma");
if (!rina) throw new Error("fixture");

beforeEach(() => {
  api.routes.clear();
  api.calls.length = 0;
  router.push.mockClear();
  router.replace.mockClear();
  respond("GET /api/auth/me", () => ({ user: null, unread: 0 }));
  respond("GET /api/consultants", () => ({ consultants: CONSULTANTS }));
  respond("GET /api/portal/bookings", () => ({ bookings: [] }));
  respond("GET /api/portal/orders", () => ({ orders: [] }));
  respond("GET /api/portal/services", () => ({ services: [] }));
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    api.calls.push({ key, body });
    const handler = api.routes.get(key) as Handler | undefined;
    if (!handler) return Response.json({ error: { code: "NOT_FOUND", message: `Tidak ada pengendali untuk ${key}` } }, { status: 404 });
    const result = handler(body);
    return result instanceof Response ? result : Response.json(result);
  }));
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 9, 27, 8, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PublicShell", () => {
  it("header memuat kotak cari, menu dengan dropdown Info Bisnis, dan menandai halaman aktif", async () => {
    route.pathname = "/konsultan/rina-kusuma";
    render(<PublicShell><p>Isi halaman</p></PublicShell>);
    const nav = within(screen.getByRole("navigation", { name: "Navigasi utama" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(["Cari Konsultan", "Chat Konsultan", "Langganan", "Konsulara Toko", "Kantor Virtual"]);
    expect(nav.getByRole("link", { name: "Cari Konsultan" }).getAttribute("aria-current")).toBe("page");
    expect(nav.getByRole("link", { name: "Chat Konsultan" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByText("Isi halaman")).toBeTruthy();
    expect(screen.getByText(/Profil contoh/)).toBeTruthy();
    expect(screen.getAllByRole("search").length).toBeGreaterThan(0);

    const info = nav.getByRole("button", { name: "Info Bisnis" });
    expect(info.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(info);
    expect(info.getAttribute("aria-expanded")).toBe("true");
    for (const [label, href] of [["Masalah A-Z", "/masalah"], ["Artikel Bisnis", "/artikel"], ["Komunitas", "/komunitas"]]) {
      expect(nav.getByRole("link", { name: label }).getAttribute("href")).toBe(href);
    }
    fireEvent.keyDown(document, { key: "Escape" });
    expect(info.getAttribute("aria-expanded")).toBe("false");
    expect(await screen.findByRole("link", { name: "Masuk" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Aktivitas Saya" })).toBeNull();
  });

  it("mengirim pencarian ke halaman /cari", () => {
    render(<PublicShell><p>Isi</p></PublicShell>);
    const field = screen.getAllByLabelText("Cari di Konsulara")[0];
    fireEvent.change(field, { target: { value: "omzet turun" } });
    fireEvent.submit(field.closest("form") as HTMLFormElement);
    expect(router.push).toHaveBeenCalledWith("/cari?q=omzet%20turun");
  });

  it("tidak menampilkan tombol melayang di pojok kanan bawah agar layar tetap bersih", () => {
    route.pathname = "/artikel";
    render(<PublicShell><p>Isi</p></PublicShell>);
    expect(screen.queryByRole("link", { name: "Chat konsultan sekarang" })).toBeNull();
  });

  it("menampilkan ikon keranjang belanja beserta jumlah barang di header dan mengosongkannya saat keluar akun", async () => {
    clearCart();
    addToCart("ebook-mulai-usaha", 2);
    respond("GET /api/auth/me", () => ({
      user: { id: "u1", email: "budi@contoh.test", name: "Budi Contoh", phone: null, role: "pebisnis", createdAt: "2026-10-01T00:00:00.000Z" },
      unread: 0,
    }));
    respond("POST /api/auth/logout", () => ({ ok: true }));
    render(<PublicShell><p>Isi</p></PublicShell>);

    const cartLinks = await screen.findAllByRole("link", { name: "Keranjang belanja, 2 barang" });
    expect(cartLinks[0].getAttribute("href")).toBe("/toko/keranjang");

    fireEvent.click(await screen.findByRole("button", { name: "Menu akun" }));
    fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
    await waitFor(() => expect(getCartLines()).toHaveLength(0));
  });
});
describe("ProblemChecker", () => {
  it("menolak kiriman kosong, lalu menampilkan diagnosa, konsultan, dan tautan ke Chat", async () => {
    render(<ProblemChecker />);
    fireEvent.click(screen.getByRole("button", { name: /Cek Masalah/ }));
    expect(screen.getByRole("alert").textContent).toContain("Ceritakan masalahmu");

    fireEvent.change(screen.getByLabelText(/Ceritakan masalah bisnismu/), { target: { value: "Omzet turun dan pelanggan sepi" } });
    fireEvent.click(screen.getByRole("button", { name: "Pelanggan sepi" }));
    expect(screen.getByRole("button", { name: "Pelanggan sepi" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText(/Tren penjualan/), { target: { value: "turun" } });
    fireEvent.click(screen.getByRole("button", { name: /Cek Masalah/ }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { name: "Hasil Cek Masalah" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pemasaran & Penjualan", level: 3 })).toBeTruthy();
    expect(screen.getByText(/pencocokan kata kunci \(MOCK\)/)).toBeTruthy();
    expect((await screen.findAllByRole("link", { name: "Buat Janji" })).length).toBeGreaterThan(0);
    const chat = screen.getByRole("link", { name: /Lanjut ke Chat/ });
    expect(chat.getAttribute("href")).toContain("/chat?q=");
    expect(decodeURIComponent(chat.getAttribute("href") ?? "")).toContain("Pelanggan sepi");

    fireEvent.click(screen.getByRole("button", { name: "Ulangi" }));
    expect(screen.queryByRole("heading", { name: "Hasil Cek Masalah" })).toBeNull();
  });

  it("teks tanpa petunjuk menampilkan peringatan, bukan diagnosa karangan", () => {
    render(<ProblemChecker initialText="halo apa kabar" />);
    fireEvent.click(screen.getByRole("button", { name: /Cek Masalah/ }));
    expect(screen.getByText("Belum cukup informasi")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Hasil Cek Masalah" })).toBeNull();
  });
});

describe("ChatView", () => {
  it("menyapa, menjawab pesan, mengikuti pilihan cepat, dan bisa dimulai ulang", () => {
    render(<ChatView />);
    const log = screen.getByRole("log", { name: "Percakapan dengan Agen Chat" });
    expect(within(log).getByText(/Aku Agen Chat Konsulara/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Kirim" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Pesan untuk Agen Chat"), { target: { value: "Omzet turun dan pelanggan sepi sejak 3 bulan" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(within(log).getByText(/Omzet turun dan pelanggan sepi sejak 3 bulan/)).toBeTruthy();
    expect(within(log).getByRole("heading", { name: "Pemasaran & Penjualan" })).toBeTruthy();
    expect((screen.getByLabelText("Pesan untuk Agen Chat") as HTMLInputElement).value).toBe("");

    fireEvent.click(within(log).getByRole("button", { name: "Berjalan 1–3 tahun" }));
    expect(within(log).getByText("Berjalan 1–3 tahun")).toBeTruthy();
    expect(within(log).getByText(/Informasi sudah cukup/)).toBeTruthy();
    expect(within(log).queryByRole("button", { name: "Berjalan 1–3 tahun" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Mulai ulang/ }));
    expect(within(log).queryByText(/Informasi sudah cukup/)).toBeNull();
    expect(within(log).getByText(/Aku Agen Chat Konsulara/)).toBeTruthy();
  });

  it("teks awal dari URL langsung diproses", () => {
    render(<ChatView initialText="Stok menumpuk dan produksi lambat" />);
    expect(screen.getByRole("heading", { name: "Operasional & Stok" })).toBeTruthy();
  });

  it("pesan krisis dijawab dengan dukungan tanpa kartu diagnosa", () => {
    render(<ChatView />);
    fireEvent.change(screen.getByLabelText("Pesan untuk Agen Chat"), { target: { value: "saya ingin bunuh diri" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(screen.getByText(/Keselamatanmu lebih penting/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: /Hasil diagnosa/ })).toBeNull();
  });
});

describe("ChatView dengan Copilot SDK", () => {
  const readyStatus = { ready: true, reason: "", model: "claude-haiku-5.5", requestsPerMinute: 20 };
  const aiResult = {
    reply: "Sepertinya promosimu belum menjangkau pembeli baru.", categoryId: "pemasaran", confidence: "sedang", urgency: "rendah",
    urgencyReasons: [], relatedCategoryIds: ["digital"], causes: ["Promosi hanya di satu kanal."], nextSteps: ["Catat omzet per kanal."],
    followUpQuestion: "Kanal mana yang paling banyak mendatangkan pembeli?", limitations: "Analisis awal oleh AI.",
  };

  function stubConsult(status: unknown, post?: () => Response | Promise<Response>) {
    const mock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (_url.startsWith("/api/consultants")) return Response.json({ consultants: CONSULTANTS });
      if (init?.method === "POST") return post ? post() : Response.json({ source: "copilot", model: "claude-haiku-5.5", result: aiResult });
      return Response.json(status);
    });
    vi.stubGlobal("fetch", mock);
    return mock;
  }

  async function openCopilot() {
    render(<ChatView />);
    const button = screen.getByRole("button", { name: "Copilot SDK (AI)" });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(button);
  }

  it("mode Copilot butuh persetujuan, mengirim percakapan, lalu menampilkan jawaban AI dan konsultan dari katalog", async () => {
    const fetchMock = stubConsult(readyStatus);
    await openCopilot();
    expect(screen.getByText("Pesanmu dikirim ke layanan Copilot (GitHub)")).toBeTruthy();
    expect(screen.getByText(/Copilot SDK · model claude-haiku-5.5/)).toBeTruthy();
    const input = screen.getByLabelText("Pesan untuk Agen Chat") as HTMLInputElement;
    expect(input.disabled).toBe(true);

    fireEvent.click(screen.getByRole("checkbox"));
    expect(input.disabled).toBe(false);
    fireEvent.change(input, { target: { value: "Omzet turun dan pelanggan sepi" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));

    const log = screen.getByRole("log");
    expect(await within(log).findByText(/Sepertinya promosimu belum menjangkau pembeli baru/)).toBeTruthy();
    expect(within(log).getByText(/Kanal mana yang paling banyak/)).toBeTruthy();
    expect(within(log).getByRole("heading", { name: "Pemasaran & Penjualan" })).toBeTruthy();
    expect(within(log).getByText(/disusun oleh model AI lewat Copilot SDK/)).toBeTruthy();
    expect((await within(log).findAllByRole("link", { name: "Buat Janji" })).length).toBeGreaterThan(0);

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post?.[0]).toBe("/api/consult");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ consent: true, provider: "copilot", messages: [{ role: "user", text: "Omzet turun dan pelanggan sepi" }] });
  });

  it("Gemini aktif otomatis bila key siap, tetap menyediakan pilihan MOCK lokal, dan mengirim dengan provider gemini", async () => {
    const fetchMock = stubConsult(
      { ...readyStatus, gemini: { ready: true, reason: "", model: "gemini-test" } },
      () => Response.json({ source: "gemini", model: "gemini-test", result: aiResult }),
    );
    render(<ChatView />);
    const button = await screen.findByRole("button", { name: "Gemini (AI)" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    const mockButton = screen.getByRole("button", { name: "MOCK (aturan)" });
    expect(mockButton.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("Pesanmu dikirim ke layanan Gemini (Google)")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Pesan untuk Agen Chat"), { target: { value: "Omzet turun" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(await within(screen.getByRole("log")).findByText(/disusun oleh model AI lewat Gemini/)).toBeTruthy();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ consent: true, provider: "gemini" });

    // Pengguna yang menolak kirim data ke AI dapat beralih kembali ke MOCK lokal
    fireEvent.click(mockButton);
    expect(mockButton.getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("Pesanmu dikirim ke layanan Gemini (Google)")).toBeNull();
  });

  it("kegagalan Copilot ditampilkan apa adanya tanpa jawaban pengganti otomatis", async () => {
    stubConsult(readyStatus, () => Response.json({ error: { code: "RATE_LIMITED", message: "Kuota atau batas Copilot tercapai." } }, { status: 429 }));
    await openCopilot();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Pesan untuk Agen Chat"), { target: { value: "stok menumpuk" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    const log = screen.getByRole("log");
    expect(await within(log).findByText(/Copilot tidak dapat menjawab: Kuota atau batas Copilot tercapai/)).toBeTruthy();
    expect(within(log).getByText(/Tidak ada jawaban pengganti otomatis/)).toBeTruthy();
    expect(within(log).queryByRole("heading", { name: "Operasional & Stok" })).toBeNull();
    expect(screen.getByLabelText("Pesan untuk Agen Chat")).toBeTruthy();
  });

  it("Copilot yang belum aktif tidak dapat dipilih dan alasannya ditampilkan", async () => {
    stubConsult({ ...readyStatus, ready: false, reason: "Copilot belum aktif. Login CLI dan isi konfigurasi lokal." });
    render(<ChatView />);
    expect(await screen.findByText(/Copilot SDK belum aktif: Copilot belum aktif/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Copilot SDK (AI)" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "MOCK (aturan)" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("pesan krisis tidak dikirim ke server, dan kembali ke MOCK memulai ulang percakapan", async () => {
    const fetchMock = stubConsult(readyStatus);
    await openCopilot();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Pesan untuk Agen Chat"), { target: { value: "saya ingin bunuh diri" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(await screen.findByText(/Keselamatanmu lebih penting/)).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "MOCK (aturan)" }));
    expect(screen.queryByText(/Keselamatanmu lebih penting/)).toBeNull();
    expect(screen.getByText(/Aku asisten otomatis \(MOCK\)/)).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});

describe("ConsultantDirectory", () => {
  it("memfilter menurut bidang, kata kunci, dan menampilkan keadaan kosong", async () => {
    render(<ConsultantDirectory />);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("10 konsultan"));
    fireEvent.click(screen.getByRole("button", { name: "Legalitas & Perizinan" }));
    expect(screen.getByRole("status").textContent).toMatch(/2 konsultan di bidang Legalitas & Perizinan/);
    fireEvent.change(screen.getByLabelText(/Cari konsultan/), { target: { value: "zzzz" } });
    expect(screen.getByText("Belum ada konsultan yang cocok")).toBeTruthy();
  });

  it("kategori awal dari URL diterapkan", async () => {
    render(<ConsultantDirectory initialCategory="sdm" />);
    expect((await screen.findByRole("button", { name: "SDM & Tim" })).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });
});

describe("alur janji dari pebisnis sampai konsultan", () => {
  const slotBody = () => api.calls.find((call) => call.key === "POST /api/bookings")?.body as Record<string, unknown> | undefined;

  it("tamu diminta masuk dulu sebelum membuat janji", async () => {
    respond("GET /api/consultants/rina-kusuma/availability", () => ({ taken: [] }));
    render(wrap(<BookingPanel consultant={rina} categoryId="keuangan" />));
    expect(await screen.findByText(/Masuk atau daftar dulu agar janjimu tersimpan/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Masuk" }).getAttribute("href")).toBe(`/masuk?next=${encodeURIComponent("/konsultan/rina-kusuma")}`);
    expect(screen.queryByRole("button", { name: /Pesan dan Lanjut Bayar/ })).toBeNull();
  });

  it("menampilkan slot kosong tanpa yang sudah terisi, menampilkan galat server, lalu mengarahkan ke invoice", async () => {
    signIn();
    respond("GET /api/consultants/rina-kusuma/availability", () => ({ taken: [{ date: "2026-10-28", time: "09:00" }] }));
    let attempts = 0;
    respond("POST /api/bookings", () => {
      attempts += 1;
      return attempts === 1 ? failure(422, "Ceritakan masalahmu minimal 10 karakter agar konsultan bisa bersiap.") : { booking: { id: "b1", invoice: { id: "inv-9" } } };
    });
    render(wrap(<BookingPanel consultant={rina} categoryId="keuangan" />));
    expect((await screen.findByLabelText(/Namamu/) as HTMLInputElement).value).toBe("Budi Contoh");
    await waitFor(() => expect(screen.getAllByRole("radio", { name: "09:00" })).toHaveLength(4));
    expect(screen.getByText(/Pembayaran masih/).textContent).toContain("simulasi");

    fireEvent.click(screen.getAllByRole("radio", { name: "09:00" })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Pesan dan Lanjut Bayar/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("minimal 10");
    expect(router.push).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Ceritakan masalahmu/), { target: { value: "Arus kas saya kosong setiap akhir bulan." } });
    fireEvent.click(screen.getByRole("button", { name: /Pesan dan Lanjut Bayar/ }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/invoice/inv-9"));
    expect(slotBody()).toMatchObject({ consultantId: "rina-kusuma", categoryId: "keuangan", contactName: "Budi Contoh", channel: "chat", date: "2026-10-27", time: "09:00" });
  });

  it("akun admin tidak dapat memesan sesi", async () => {
    signIn({ ...USER, role: "admin" });
    respond("GET /api/consultants/rina-kusuma/availability", () => ({ taken: [] }));
    render(wrap(<BookingPanel consultant={rina} />));
    expect(await screen.findByText("Akun admin tidak dapat memesan sesi")).toBeTruthy();
  });

  const booking = (overrides: Record<string, unknown> = {}) => ({
    id: "b1", consultantId: "rina-kusuma", consultantName: "Rina Kusuma, M.M.", consultantTitle: "Konsultan Keuangan UMKM", consultantReal: false, categoryId: "keuangan",
    contactName: "Budi", topic: "Arus kas saya kosong setiap akhir bulan.", channel: "chat", date: "2026-10-28", time: "09:00", priceIdr: 150000, status: "menunggu",
    createdAt: "2026-10-27T01:00:00.000Z", invoice: { id: "inv-1", number: "INV-20261027-0001", status: "dibayar" }, conversationId: null, canReview: false, reviewed: false, cancelRefund: "penuh", ...overrides,
  });

  it("Janji Saya kosong menawarkan pencarian konsultan", async () => {
    respond("GET /api/bookings", () => ({ bookings: [] }));
    render(<MyBookings />);
    expect(await screen.findByText("Belum ada janji")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cari Konsultan" }).getAttribute("href")).toBe("/konsultan");
  });

  it("janji belum dibayar menampilkan tautan bayar, dan pembatalan meminta konfirmasi dengan kebijakan dana", async () => {
    let list = [booking({ status: "menunggu_pembayaran", invoice: { id: "inv-1", number: "INV-1", status: "belum_dibayar" } })];
    respond("GET /api/bookings", () => ({ bookings: list }));
    respond("POST /api/bookings/b1/action", () => { list = [booking({ status: "dibatalkan", cancelRefund: null })]; return { booking: list[0] }; });
    render(<MyBookings />);
    expect(await screen.findByText("Menunggu pembayaran")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Bayar sekarang" }).getAttribute("href")).toBe("/invoice/inv-1");
    fireEvent.click(screen.getByRole("button", { name: "Batalkan janji" }));
    expect(screen.getByText(/Pemesanan dibatalkan dan jadwal dilepas/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tidak jadi" }));
    expect(api.calls.some((call) => call.key === "POST /api/bookings/b1/action")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Batalkan janji" }));
    fireEvent.click(screen.getByRole("button", { name: "Ya, batalkan" }));
    expect(await screen.findByText("Dibatalkan")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Batalkan janji" })).toBeNull();
  });

  it("janji dikonfirmasi menautkan ke ruang chat dan memperingatkan tidak ada pengembalian dana", async () => {
    respond("GET /api/bookings", () => ({ bookings: [booking({ status: "dikonfirmasi", conversationId: "c1", cancelRefund: "tidak" })] }));
    render(<MyBookings />);
    expect((await screen.findByRole("link", { name: /Buka Ruang Chat/ })).getAttribute("href")).toBe("/konsultasi/c1");
    fireEvent.click(screen.getByRole("button", { name: "Batalkan janji" }));
    expect(screen.getByText(/pembayaran tidak dikembalikan/)).toBeTruthy();
  });

  it("sesi selesai dapat diberi ulasan, dengan validasi dari server", async () => {
    let reviewed = false;
    respond("GET /api/bookings", () => ({ bookings: [booking({ status: "selesai", consultantReal: true, canReview: !reviewed, reviewed, cancelRefund: null })] }));
    respond("POST /api/bookings/b1/review", (body) => {
      if ((body as { text: string }).text.length < 10) return failure(422, "Ulasan minimal 10 karakter.");
      reviewed = true;
      return { review: {} };
    });
    render(<MyBookings />);
    fireEvent.click(await screen.findByRole("button", { name: /Beri ulasan/ }));
    fireEvent.click(screen.getByRole("radio", { name: "4 bintang" }));
    fireEvent.click(screen.getByRole("button", { name: "Kirim ulasan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("minimal 10");
    fireEvent.change(screen.getByLabelText("Ulasanmu"), { target: { value: "Sangat membantu menata arus kas." } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim ulasan" }));
    expect(await screen.findByText("Ulasan terkirim")).toBeTruthy();
    expect(api.calls.filter((call) => call.key === "POST /api/bookings/b1/review").at(-1)?.body).toEqual({ rating: 4, text: "Sangat membantu menata arus kas." });
  });

  it("kesalahan memuat janji ditampilkan", async () => {
    respond("GET /api/bookings", () => failure(401, "Masuk dulu untuk melanjutkan."));
    render(<MyBookings />);
    expect((await screen.findByRole("alert")).textContent).toContain("Masuk dulu");
  });
});

describe("Portal Konsultan", () => {
  it("tamu melihat ajakan mendaftar sebagai konsultan beserta aturan verifikasi", async () => {
    render(wrap(<ConsultantPortal />));
    expect(await screen.findByText("Bergabung sebagai konsultan resmi")).toBeTruthy();
    expect(screen.getByText(/Verifikasi ketat oleh Admin/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Daftar sebagai konsultan" }).getAttribute("href")).toBe("/daftar?peran=konsultan");
  });

  it("akun pebisnis diarahkan mendaftar akun konsultan terpisah", async () => {
    signIn();
    render(wrap(<ConsultantPortal />));
    expect(await screen.findByText("Akunmu terdaftar sebagai pebisnis")).toBeTruthy();
  });

  it("konsultan baru mengisi profil dan mengirimkannya untuk diverifikasi", async () => {
    signIn({ ...USER, role: "konsultan", name: "Sari Dewi" });
    respond("GET /api/consultants/me", () => ({ consultant: null }));
    respond("PUT /api/consultants/me", (body) => ({ consultant: { ...(body as object), id: "k-1", status: "pending", real: true, photoUrl: null, rejectionReason: null } }));
    render(wrap(<ConsultantPortal />));
    expect(await screen.findByText("Verifikasi ketat demi melindungi pebisnis dari konsultan palsu")).toBeTruthy();
    expect((screen.getByLabelText("Nama tampilan") as HTMLInputElement).value).toBe("Sari Dewi");
    fireEvent.change(screen.getByLabelText("Judul profesi"), { target: { value: "Konsultan keuangan UMKM" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Keuangan & Modal" }));
    fireEvent.change(screen.getByLabelText("Kota"), { target: { value: "Bandung" } });
    fireEvent.change(screen.getByLabelText("Perkenalan singkat"), { target: { value: "Mendampingi pemilik usaha kecil merapikan arus kas dan menentukan harga jual." } });
    fireEvent.change(screen.getByLabelText(/Keahlian/), { target: { value: "Arus kas, Harga pokok" } });
    fireEvent.change(screen.getByLabelText(/Bukti keahlian, pendidikan/), { target: { value: "Praktisi keuangan sembilan tahun." } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim untuk diverifikasi" }));
    expect(await screen.findByText("Menunggu verifikasi admin")).toBeTruthy();
    const sent = api.calls.find((call) => call.key === "PUT /api/consultants/me")?.body as Record<string, unknown>;
    expect(sent).toMatchObject({ name: "Sari Dewi", title: "Konsultan keuangan UMKM", expertise: ["Arus kas", "Harga pokok"], priceIdr: 150000, days: [1, 2, 3, 4, 5], slots: ["09:00", "10:00", "13:00"] });
    expect(sent.categories).toHaveLength(1);
    expect(screen.getByText("Permintaan sesi masuk")).toBeTruthy();
  });

  it("konsultan terverifikasi menanggapi permintaan sesi yang sudah dibayar", async () => {
    signIn({ ...USER, role: "konsultan" });
    respond("GET /api/consultants/me", () => ({ consultant: { id: "k-1", name: "Sari", title: "Konsultan", status: "verified", categories: ["keuangan"], photoUrl: null, rejectionReason: null, experienceYears: 5, rating: 0, reviews: 0, priceIdr: 150000, city: "Bandung", online: true, bio: "Bio", expertise: ["Arus kas"], days: [1], slots: ["09:00"], real: true } }));
    let status = "menunggu";
    const incoming = () => ({ id: "b1", consultantId: "k-1", consultantName: "Sari", consultantTitle: "", consultantReal: true, categoryId: "keuangan", contactName: "Budi", topic: "Arus kas saya kosong.", channel: "chat", date: "2026-10-28", time: "09:00", priceIdr: 150000, status, createdAt: "2026-10-27T01:00:00.000Z", invoice: null, conversationId: status === "dikonfirmasi" ? "c1" : null, canReview: false, reviewed: false, cancelRefund: null });
    respond("GET /api/portal/bookings", () => ({ bookings: [incoming()] }));
    respond("POST /api/bookings/b1/action", () => { status = "dikonfirmasi"; return { booking: incoming() }; });
    respond("GET /api/community/pending", () => ({ pending: [] }));
    render(wrap(<ConsultantPortal />));
    expect(await screen.findByText("Permintaan sesi masuk")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Terima sesi" }));
    expect(await screen.findByText("Dikonfirmasi")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Buka Ruang Chat/ }).getAttribute("href")).toBe("/konsultasi/c1");
    expect(screen.getByRole("button", { name: "Tandai selesai" })).toBeTruthy();
    expect(screen.getByText("Tidak ada pertanyaan yang menunggu jawabanmu")).toBeTruthy();
  });

  it("admin memakai mode operator, dan Agen Promosi membuat materi dari profil contoh terpilih", async () => {
    signIn({ ...USER, role: "admin" });
    respond("GET /api/portal/bookings", () => ({ bookings: [] }));
    respond("GET /api/portal/orders", () => ({ orders: [] }));
    respond("GET /api/community/pending", () => ({ pending: [] }));
    render(wrap(<ConsultantPortal />));
    expect(await screen.findByText("Mode operator")).toBeTruthy();
    expect(await screen.findByText("Belum ada permintaan sesi")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Penawaran khusus/), { target: { value: "Sesi pertama diskon 20%" } });
    fireEvent.click(screen.getByRole("button", { name: /Buat materi promosi/ }));
    expect(screen.getByText("Caption Instagram")).toBeTruthy();
    expect(screen.getAllByText(/Sesi pertama diskon 20%/, { selector: "pre" }).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "andi-fadli" } });
    expect(screen.queryByText("Caption Instagram")).toBeNull();
    await waitFor(() => expect(api.calls.some((call) => call.key === "GET /api/portal/orders")).toBe(true));
  });
});

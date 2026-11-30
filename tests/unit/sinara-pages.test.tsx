// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import JasaPage from "@/app/jasa/page";
import MasalahPage from "@/app/masalah/page";
import PrivasiPage from "@/app/privasi/page";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import SyaratPage from "@/app/syarat/page";
import TentangPage from "@/app/tentang/page";
import { JsonLd } from "@/components/json-ld";
import { PublicShell } from "@/components/layout/public-shell";
import { AuthProvider } from "@/features/platform/auth-context";
import { OrderPanel } from "@/features/sinara/order-panel";
import { MyOrders, PortalOrders } from "@/features/sinara/order-lists";
import { ProblemIndex } from "@/features/sinara/problem-index";
import { ServiceCatalog } from "@/features/sinara/service-catalog";
import { findService, SERVICES } from "@/features/sinara/services";
import { CONSULTANTS } from "@/features/sinara/consultants";

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));
vi.mock("@/server/platform/consultants", async () => ({ listPublicConsultants: () => CONSULTANTS }));
vi.mock("@/server/platform/services", async () => ({ listServices: () => SERVICES }));

const route = vi.hoisted(() => ({ pathname: "/" }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: router.push, replace: router.replace }),
  useSearchParams: () => new URLSearchParams(),
}));
const download = vi.hoisted(() => vi.fn());
vi.mock("@/lib/browser-download", () => ({ downloadBlob: download }));

// API tiruan: kunci "METODE /path" (tanpa query) ke pengendali. Pengendali menerima body JSON.
type Handler = (body: unknown) => unknown;
const api = vi.hoisted(() => ({ routes: new Map<string, unknown>(), calls: [] as { key: string; body: unknown }[] }));
const respond = (key: string, handler: Handler) => api.routes.set(key, handler);
const USER = { id: "u1", email: "budi@contoh.test", name: "Budi Contoh", phone: null, role: "pebisnis", createdAt: "2026-10-01T00:00:00.000Z" };
const signIn = (user: Record<string, unknown> = USER) => respond("GET /api/auth/me", () => ({ user, unread: 0 }));

beforeEach(() => {
  api.routes.clear();
  api.calls.length = 0;
  respond("GET /api/auth/me", () => ({ user: null, unread: 0 }));
  respond("GET /api/services", () => ({ services: SERVICES }));
  respond("GET /api/consultants", () => ({ consultants: CONSULTANTS }));
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    api.calls.push({ key, body });
    const handler = api.routes.get(key) as Handler | undefined;
    if (!handler) return Response.json({ error: { code: "NOT_FOUND", message: `Tidak ada pengendali untuk ${key}` } }, { status: 404 });
    const result = handler(body);
    return result instanceof Response ? result : Response.json(result);
  }));
  download.mockClear();
  router.push.mockClear();
  router.replace.mockClear();
  route.pathname = "/";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const failure = (status: number, message: string) => Response.json({ error: { code: "INVALID_INPUT", message } }, { status });
const wrap = (node: React.ReactNode) => <AuthProvider>{node}</AuthProvider>;

describe("Masalah A-Z", () => {
  it("menampilkan semua masalah, mencari, memfilter bidang, dan menyediakan lompat huruf", () => {
    render(<ProblemIndex />);
    expect(screen.getByRole("status").textContent).toContain("24 masalah");
    const letters = within(screen.getByRole("navigation", { name: "Lompat ke huruf" })).getAllByRole("link");
    expect(letters.length).toBeGreaterThan(5);
    expect(letters.every((link) => link.getAttribute("href")?.startsWith("#huruf-"))).toBe(true);

    fireEvent.change(screen.getByLabelText("Cari masalah bisnis"), { target: { value: "omzet" } });
    expect(screen.getByRole("link", { name: /Omzet Turun/ }).getAttribute("href")).toBe("/masalah/omzet-turun");

    fireEvent.change(screen.getByLabelText("Cari masalah bisnis"), { target: { value: "zzzzqq" } });
    expect(screen.getByText("Belum ada masalah yang cocok")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Cari masalah bisnis"), { target: { value: "" } });

    fireEvent.click(screen.getByRole("button", { name: "SDM & Tim" }));
    expect(screen.getByRole("button", { name: "SDM & Tim" }).getAttribute("aria-pressed")).toBe("true");
    const shown = Number(/^(\d+)/.exec(screen.getByRole("status").textContent ?? "")?.[1]);
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(24);
    expect(screen.getByRole("link", { name: /Karyawan Sering Keluar/ })).toBeTruthy();
  });

  it("halaman indeks memuat judul dan tautan Cek Masalah", () => {
    render(<MasalahPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Masalah Bisnis A-Z" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Tidak menemukan/ }).getAttribute("href")).toBe("/cek-masalah");
  });
});

describe("Marketplace jasa dan pesanan", () => {
  const service = findService("hitung-ulang-harga-pokok");
  if (!service) throw new Error("fixture");

  it("katalog memfilter menurut bidang dan menautkan ke detail jasa", async () => {
    render(<ServiceCatalog />);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("12 jasa"));
    fireEvent.click(screen.getByRole("button", { name: "Legalitas & Perizinan" }));
    expect(screen.getByRole("status").textContent).toContain("3 jasa");
    expect(screen.getByRole("link", { name: "Pendampingan Pengurusan NIB" }).getAttribute("href")).toBe("/jasa/pendampingan-nib");
    fireEvent.click(screen.getByRole("button", { name: "SDM & Tim" }));
    expect(screen.getByRole("status").textContent).toContain("1 jasa");
  });

  it("halaman Jasa memuat judul dan catatan demo", () => {
    render(<JasaPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Jasa Konsultan" })).toBeTruthy();
    expect(screen.getByText(/Jasa bertanda Contoh ditangani operator/)).toBeTruthy();
  });

  it("tamu diminta masuk sebelum memesan jasa", async () => {
    render(wrap(<OrderPanel service={service} />));
    expect(await screen.findByText(/Masuk atau daftar dulu untuk memesan jasa ini/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Masuk" }).getAttribute("href")).toBe(`/masuk?next=${encodeURIComponent(`/jasa/${service.id}`)}`);
    expect(screen.queryByRole("button", { name: /Pesan dan Lanjut Bayar/ })).toBeNull();
  });

  it("memesan jasa: galat server ditampilkan, lalu berhasil dan diarahkan ke invoice", async () => {
    signIn();
    let attempts = 0;
    respond("POST /api/orders", () => {
      attempts += 1;
      return attempts === 1 ? failure(422, "Ceritakan kebutuhanmu minimal 10 karakter.") : { order: { id: "o1", invoice: { id: "inv-1" } } };
    });
    render(wrap(<OrderPanel service={service} />));
    expect((await screen.findByLabelText("Namamu") as HTMLInputElement).value).toBe("Budi Contoh");
    expect(screen.getByText(/Pembayaran masih/).textContent).toContain("simulasi");
    fireEvent.click(screen.getByRole("button", { name: /Pesan dan Lanjut Bayar/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("minimal 10");
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Ceritakan kebutuhanmu"), { target: { value: "Saya ingin menghitung ulang harga produk kue saya." } });
    fireEvent.click(screen.getByRole("button", { name: /Pesan dan Lanjut Bayar/ }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/invoice/inv-1"));
    expect(api.calls.at(-1)?.body).toEqual({ serviceId: service.id, contactName: "Budi Contoh", notes: "Saya ingin menghitung ulang harga produk kue saya." });
  });

  it("akun admin tidak dapat memesan jasa", async () => {
    signIn({ ...USER, role: "admin" });
    render(wrap(<OrderPanel service={service} />));
    expect(await screen.findByText("Akun admin tidak dapat memesan jasa")).toBeTruthy();
  });

  const order = (overrides: Record<string, unknown> = {}) => ({
    id: "o1", serviceId: service.id, serviceTitle: service.title, consultantId: service.consultantId, consultantName: "Konsultan Contoh", contactName: "Budi", notes: "Mohon bantu hitung ulang harga.",
    priceIdr: service.priceIdr, status: "menunggu", createdAt: "2026-10-27T01:00:00.000Z",
    invoice: { id: "inv-1", number: "INV-20261027-0001", status: "dibayar" }, ...overrides,
  });

  it("Pesanan Saya menampilkan status, tautan invoice, dan pembatalan", async () => {
    let orders = [order({ status: "menunggu_pembayaran", invoice: { id: "inv-1", number: "INV-1", status: "belum_dibayar" } })];
    respond("GET /api/orders", () => ({ orders }));
    respond("POST /api/orders/o1/action", () => { orders = [order({ status: "dibatalkan" })]; return { order: orders[0] }; });
    render(<MyOrders />);
    expect(await screen.findByText("Menunggu pembayaran")).toBeTruthy();
    expect(screen.getByRole("link", { name: service.title }).getAttribute("href")).toBe(`/jasa/${service.id}`);
    expect(screen.getByRole("link", { name: "Bayar sekarang" }).getAttribute("href")).toBe("/invoice/inv-1");
    fireEvent.click(screen.getByRole("button", { name: "Batalkan pesanan" }));
    expect(await screen.findByText("Dibatalkan")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Batalkan pesanan" })).toBeNull();
    expect(api.calls.some((call) => call.key === "POST /api/orders/o1/action" && (call.body as { action: string }).action === "cancel")).toBe(true);
  });

  it("operator menerima, lalu menyelesaikan pesanan jasa; penolakan meminta alasan", async () => {
    let current = order();
    respond("GET /api/portal/orders", () => ({ orders: [current] }));
    respond("POST /api/orders/o1/action", (body) => {
      const action = (body as { action: string }).action;
      if (action === "reject" && !(body as { reason?: string }).reason) return failure(422, "Tulis alasan singkat agar pihak lain mengerti.");
      current = order({ status: action === "accept" ? "diproses" : action === "complete" ? "selesai" : "ditolak" });
      return { order: current };
    });
    render(<PortalOrders consultantId={service.consultantId} />);
    fireEvent.click(await screen.findByRole("button", { name: "Tolak" }));
    fireEvent.click(screen.getByRole("button", { name: "Tolak pesanan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("alasan");
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    fireEvent.click(screen.getByRole("button", { name: "Terima dan proses" }));
    expect(await screen.findByText("Sedang diproses")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tolak" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tandai selesai" }));
    expect(await screen.findByText("Selesai")).toBeTruthy();
  });

  it("daftar pesanan kosong menawarkan tautan ke Jasa", async () => {
    respond("GET /api/orders", () => ({ orders: [] }));
    render(<MyOrders />);
    expect(await screen.findByText("Belum ada pesanan jasa")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat Jasa" }).getAttribute("href")).toBe("/jasa");
  });
});

describe("Halaman kepercayaan", () => {
  it("Tentang, Privasi, dan Syarat menyatakan batasan layanan tanpa klaim berlebihan", () => {
    const about = render(<TentangPage />);
    expect(screen.getByText("Konsulara masih dalam tahap pengembangan")).toBeTruthy();
    expect(screen.getByText(/Pembayaran belum nyata/)).toBeTruthy();
    about.unmount();
    const terms = render(<SyaratPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Syarat Layanan" })).toBeTruthy();
    expect(screen.getByText(/bukan nasihat hukum, pajak, keuangan/)).toBeTruthy();
    expect(screen.getByText(/pembayaran bersifat simulasi/)).toBeTruthy();
    terms.unmount();
    render(<PrivasiPage />);
    expect(screen.getAllByText(/konsulara_session/).length).toBeGreaterThan(0);
    expect(screen.getByText(/belum terhubung ke penyedia mana pun/)).toBeTruthy();
    expect(screen.getByText(/Draf, belum ditinjau ahli hukum/)).toBeTruthy();
  });
});

describe("Kerangka situs publik", () => {
  it("tamu hanya melihat Masuk dan Daftar tanpa Aktivitas Saya; pengguna masuk dapat membuka menu akun dan keluar", async () => {
    route.pathname = "/";
    const guest = render(<PublicShell><p>Isi</p></PublicShell>);
    expect((await screen.findAllByRole("link", { name: "Masuk" }))[0].getAttribute("href")).toBe("/masuk");
    expect(screen.getAllByRole("link", { name: "Daftar" })[0].getAttribute("href")).toBe("/daftar");
    expect(screen.queryByRole("link", { name: "Aktivitas Saya" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Notifikasi/ })).toBeNull();
    guest.unmount();

    respond("GET /api/auth/me", () => ({ user: USER, unread: 3 }));
    respond("POST /api/auth/logout", () => ({ ok: true }));
    render(<PublicShell><p>Isi</p></PublicShell>);
    expect((await screen.findByRole("link", { name: /Notifikasi, 3 belum dibaca/ })).getAttribute("href")).toBe("/notifikasi");
    expect(screen.getAllByRole("link", { name: "Aktivitas Saya" })[0].getAttribute("href")).toBe("/janji");
    expect(screen.queryByRole("link", { name: "Dashboard Admin" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu akun" }));
    expect(screen.getByRole("link", { name: "Akun Saya" }).getAttribute("href")).toBe("/akun");
    expect(screen.getByRole("link", { name: "Ruang Chat" }).getAttribute("href")).toBe("/konsultasi");
    fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
    await waitFor(() => expect(api.calls.some((call) => call.key === "POST /api/auth/logout")).toBe(true));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  });

  it("admin dan konsultan mendapat tautan sesuai perannya", async () => {
    signIn({ ...USER, role: "admin" });
    const admin = render(<PublicShell><p>Isi</p></PublicShell>);
    expect((await screen.findByRole("link", { name: "Dashboard Admin" })).getAttribute("href")).toBe("/admin");
    admin.unmount();
    signIn({ ...USER, role: "konsultan" });
    render(<PublicShell><p>Isi</p></PublicShell>);
    fireEvent.click(await screen.findByRole("button", { name: "Menu akun" }));
    expect(screen.getByRole("link", { name: "Portal Konsultan" }).getAttribute("href")).toBe("/portal-konsultan");
  });

  it("footer memuat layanan, akun, dan tautan informasi", () => {
    route.pathname = "/masalah/omzet-turun";
    render(<PublicShell><p>Isi</p></PublicShell>);
    const services = within(screen.getByRole("navigation", { name: "Layanan" }));
    expect(services.getAllByRole("link")).toHaveLength(5);
    expect(services.queryByRole("link", { name: "Toko" })).toBeNull();
    expect(services.queryByRole("link", { name: "Artikel" })).toBeNull();
    expect(services.queryByRole("link", { name: "Komunitas" })).toBeNull();
    const account = within(screen.getByRole("navigation", { name: "Akun dan konsultan" }));
    expect(account.getByRole("link", { name: "Untuk Konsultan" }).getAttribute("href")).toBe("/portal-konsultan");
    expect(account.getByRole("link", { name: "Kantor Virtual Tim Agen" }).getAttribute("href")).toBe("/office");
    const info = within(screen.getByRole("navigation", { name: "Informasi" }));
    expect(info.getByRole("link", { name: "Kebijakan Privasi" }).getAttribute("href")).toBe("/privasi");
    expect(info.getByRole("link", { name: "Syarat Layanan" }).getAttribute("href")).toBe("/syarat");
    expect(info.getByRole("link", { name: "Tentang Kami" }).getAttribute("href")).toBe("/tentang");
  });
});
describe("SEO", () => {
  it("sitemap memuat halaman publik dan tidak memuat halaman pribadi", async () => {
    const urls = (await sitemap()).map((item) => item.url);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toContain("http://localhost:3000/");
    expect(urls).toContain("http://localhost:3000/masalah/omzet-turun");
    expect(urls.some((url) => url.includes("/alat"))).toBe(false);
    expect(urls).toContain("http://localhost:3000/konsultan/rina-kusuma");
    expect(urls).toContain("http://localhost:3000/jasa/pendampingan-nib");
    expect(urls.some((url) => url.includes("localhost:3000/toko"))).toBe(false);
    expect(urls.some((url) => url.includes("localhost:3000/langganan"))).toBe(false);
    expect(urls.some((url) => url.includes("localhost:3000/artikel"))).toBe(false);
    expect(urls.some((url) => url.includes("localhost:3000/komunitas"))).toBe(false);
    for (const path of ["/janji", "/dashboard", "/analyses", "/api", "/office", "/portal-konsultan", "/admin", "/akun", "/invoice", "/konsultasi", "/notifikasi", "/masuk"]) {
      expect(urls.some((url) => url.includes(`localhost:3000${path}`))).toBe(false);
    }
    // 9 halaman tetap + 10 konsultan + 24 masalah + 12 jasa
    expect(urls).toHaveLength(9 + 10 + 24 + 12);
  });

  it("robots mengizinkan situs publik, melarang API, Kantor Virtual, dan halaman akun, dan menunjuk sitemap", () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rule.allow).toBe("/");
    expect(rule.disallow).toEqual(expect.arrayContaining(["/api/", "/office", "/akun", "/janji", "/admin", "/invoice", "/konsultasi", "/notifikasi", "/portal-konsultan"]));
    expect(result.sitemap).toBe("http://localhost:3000/sitemap.xml");
  });

  it("JSON-LD meng-escape tanda kurung sudut agar tidak dapat menutup tag script", () => {
    const { container } = render(<JsonLd data={{ headline: "</script><img src=x onerror=alert(1)>" }} />);
    const script = container.querySelector("script");
    expect(script?.getAttribute("type")).toBe("application/ld+json");
    expect(script?.textContent).not.toContain("<");
    expect(JSON.parse(script?.textContent ?? "{}").headline).toBe("</script><img src=x onerror=alert(1)>");
  });
});

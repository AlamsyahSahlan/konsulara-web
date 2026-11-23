// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ConsultantsPanel } from "@/features/admin/consultants-panel";
import { ConsultantServices, ServicesPanel } from "@/features/admin/services-panel";
import { TransactionsPanel } from "@/features/admin/transactions-panel";
import { CONSULTANTS } from "@/features/sinara/consultants";
import { SERVICES, type ServiceItem } from "@/features/sinara/services";
import type { ConsultantRecord } from "@/server/platform/consultants";
import { withDialogSupport } from "./dialog-fixture";

withDialogSupport();

const REASON = "Tindakan sudah diperiksa dan riwayat tetap dipertahankan.";
const PROFILE: ConsultantRecord = {
  ...CONSULTANTS[0], id: "real-1", name: "Konsultan Uji", real: true, rating: 0, reviews: 0, photoUrl: null,
  status: "verified", ownerUserId: "owner-1", credentialsNote: "Pengalaman konsultan untuk pengujian.",
  profileUrl: null, rejectionReason: null, createdAt: "2026-11-01T01:00:00.000Z", updatedAt: "2026-11-01T01:00:00.000Z",
  verifiedAt: "2026-11-01T01:00:00.000Z", archivedAt: null, archiveReason: null,
};
const SERVICE: ServiceItem = { ...SERVICES[0], id: "service-1", title: "Jasa Pendampingan Uji", consultantId: PROFILE.id, consultant: PROFILE, published: false };
const routes = new Map<string, (body: Record<string, unknown>) => unknown>();
const calls: { key: string; body: Record<string, unknown> }[] = [];
const fail = (message: string) => Response.json({ error: { code: "CONFLICT", message } }, { status: 409 });
const called = (key: string) => calls.filter((item) => item.key === key);
const dialog = () => within(screen.getByRole("dialog"));
const reason = () => fireEvent.change(dialog().getByLabelText("Alasan tindakan"), { target: { value: REASON } });

beforeEach(() => {
  routes.clear();
  calls.length = 0;
  routes.set("GET /api/admin/consultants", () => ({ consultants: [PROFILE] }));
  routes.set("GET /api/admin/consultants/demo", () => ({ enabled: true, consultants: [{ ...CONSULTANTS[0], hidden: false }] }));
  routes.set("GET /api/admin/services", () => ({ services: [SERVICE] }));
  routes.set("GET /api/portal/services", () => ({ services: [SERVICE] }));
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : {};
    calls.push({ key, body });
    const handler = routes.get(key);
    if (!handler) return fail(`Pengendali tidak ditemukan: ${key}`);
    const result = handler(body);
    return result instanceof Response ? result : Response.json(result);
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("konfirmasi tindakan konsultan", () => {
  it("mengarsipkan dahulu, menunjukkan galat server, lalu meminta nama persis dan jenis profil sebelum hapus permanen", async () => {
    let records = [PROFILE];
    let attempts = 0;
    routes.set("GET /api/admin/consultants", () => ({ consultants: records }));
    routes.set("POST /api/admin/consultants/real-1", () => {
      if (++attempts === 1) return fail("Masih ada sesi aktif. Selesaikan dahulu.");
      records = [{ ...PROFILE, status: "archived", archiveReason: REASON }];
      return { consultant: records[0] };
    });
    routes.set("DELETE /api/admin/consultants/real-1", () => { records = []; return { ok: true }; });
    render(<ConsultantsPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Arsipkan" }));
    expect(screen.queryByRole("button", { name: "Hapus permanen" })).toBeNull();
    expect((dialog().getByRole("button", { name: "Arsipkan" }) as HTMLButtonElement).disabled).toBe(true);
    reason();
    fireEvent.click(dialog().getByRole("button", { name: "Arsipkan" }));
    expect((await dialog().findByRole("alert")).textContent).toContain("sesi aktif");
    fireEvent.click(dialog().getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Arsipkan" }));
    reason();
    fireEvent.click(dialog().getByRole("button", { name: "Arsipkan" }));
    expect(await screen.findByText("Diarsipkan", { selector: "span" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus permanen" }));
    reason();
    const confirm = dialog().getByRole("button", { name: "Hapus permanen" }) as HTMLButtonElement;
    fireEvent.change(dialog().getByLabelText("Ketik persis: Konsultan Uji"), { target: { value: "nama lain" } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(dialog().getByLabelText("Ketik persis: Konsultan Uji"), { target: { value: PROFILE.name } });
    fireEvent.change(dialog().getByLabelText("Jenis profil yang dihapus"), { target: { value: "duplicate" } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => expect(called("DELETE /api/admin/consultants/real-1")).toHaveLength(1));
    expect(called("DELETE /api/admin/consultants/real-1")[0].body).toEqual({ reason: REASON, confirmationName: PROFILE.name, purpose: "duplicate" });
    expect(await screen.findByText("Belum ada konsultan pada status ini")).toBeTruthy();
  });

  it("pemulihan memakai alasan tanpa menjanjikan verifikasi otomatis", async () => {
    routes.set("GET /api/admin/consultants", () => ({ consultants: [{ ...PROFILE, status: "archived", archiveReason: REASON }] }));
    routes.set("POST /api/admin/consultants/real-1", () => ({ consultant: { ...PROFILE, status: "suspended" } }));
    render(<ConsultantsPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Pulihkan" }));
    expect(dialog().getByText(/tidak otomatis menjadi terverifikasi/)).toBeTruthy();
    reason();
    fireEvent.click(dialog().getByRole("button", { name: "Pulihkan" }));
    await waitFor(() => expect(called("POST /api/admin/consultants/real-1")).toHaveLength(1));
    expect(called("POST /api/admin/consultants/real-1")[0].body).toEqual({ action: "restore", reason: REASON });
  });

  it("profil contoh dapat disembunyikan satu per satu maupun seluruhnya dengan alasan", async () => {
    routes.set("PUT /api/admin/consultants/demo", () => ({ ok: true }));
    render(<ConsultantsPanel />);
    fireEvent.click(screen.getByRole("tab", { name: "Profil contoh" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sembunyikan profil" }));
    reason();
    fireEvent.click(dialog().getByRole("button", { name: "Simpan pengaturan" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan semua profil contoh" }));
    reason();
    fireEvent.click(dialog().getByRole("button", { name: "Simpan pengaturan" }));
    await waitFor(() => expect(called("PUT /api/admin/consultants/demo")).toHaveLength(2));
    expect(called("PUT /api/admin/consultants/demo").map((item) => item.body)).toEqual([
      { scope: "profile", id: CONSULTANTS[0].id, hidden: true, reason: REASON },
      { scope: "all", enabled: false, reason: REASON },
    ]);
  });
});

describe("pengelolaan jasa dan transaksi", () => {
  it("jasa baru disimpan tersembunyi, daftar hasil/keperluan dipecah per baris, penyedia dipilih secara eksplisit", async () => {
    routes.set("POST /api/admin/services", () => ({ service: SERVICE }));
    render(<ServicesPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Tambah jasa" }));
    fireEvent.change(screen.getByLabelText("Judul jasa"), { target: { value: "Paket Keuangan Baru" } });
    fireEvent.change(screen.getByLabelText("Konsultan penyedia"), { target: { value: PROFILE.id } });
    fireEvent.change(screen.getByLabelText("Deskripsi jasa"), { target: { value: "Pendampingan catatan keuangan untuk usaha kecil." } });
    fireEvent.change(screen.getByLabelText("Hasil yang diterima (satu per baris)"), { target: { value: "Laporan\n\n Catatan " } });
    fireEvent.change(screen.getByLabelText("Yang perlu disiapkan (satu per baris)"), { target: { value: "Data transaksi" } });
    expect((screen.getByLabelText("Tampil di katalog jasa") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Simpan jasa" }));
    await waitFor(() => expect(called("POST /api/admin/services")).toHaveLength(1));
    expect(called("POST /api/admin/services")[0].body).toMatchObject({ title: "Paket Keuangan Baru", consultantId: PROFILE.id, published: false, deliverables: ["Laporan", "Catatan"], needs: ["Data transaksi"] });
  });

  it("konsultan tidak memiliki tombol hapus atau pilihan penyedia lain", async () => {
    render(<ConsultantServices consultant={PROFILE} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ubah" }));
    const options = within(screen.getByLabelText("Konsultan penyedia")).getAllByRole("option");
    expect(options.map((item) => (item as HTMLOptionElement).value)).toEqual(["", PROFILE.id]);
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("button", { name: "Hapus permanen" })).toBeNull();
    expect(calls.some((item) => item.key.includes("/api/admin/"))).toBe(false);
  });

  it("jasa bersejarah yang gagal dihapus tetap tampil dengan galat di dialog", async () => {
    routes.set("DELETE /api/admin/services/service-1", () => fail("Jasa sudah pernah dipesan. Riwayat tidak boleh dihapus."));
    render(<ServicesPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Hapus permanen" }));
    reason();
    fireEvent.change(dialog().getByLabelText(`Ketik persis: ${SERVICE.title}`), { target: { value: SERVICE.title } });
    fireEvent.click(dialog().getByRole("button", { name: "Hapus permanen" }));
    expect((await dialog().findByRole("alert")).textContent).toContain("Riwayat tidak boleh dihapus");
    expect(called("DELETE /api/admin/services/service-1")[0].body).toEqual({ reason: REASON, confirmationName: SERVICE.title });
    fireEvent.click(dialog().getByRole("button", { name: "Batal" }));
    expect(screen.getByText(SERVICE.title)).toBeTruthy();
  });

  it("transaksi hanya memiliki pembatalan beralasan dan tetap ditampilkan setelah dibatalkan", async () => {
    let status = "dikonfirmasi";
    routes.set("GET /api/admin/transactions", () => ({
      bookings: [{
        id: "booking-1", consultantId: PROFILE.id, consultantName: PROFILE.name, consultantTitle: PROFILE.title, consultantReal: true, categoryId: "keuangan",
        contactName: "Budi", topic: "Arus kas usaha", channel: "chat", date: "2026-11-05", time: "09:00", priceIdr: 150000, status,
        createdAt: "2026-11-01T01:00:00.000Z", invoice: null, conversationId: null, canReview: false, reviewed: false, cancelRefund: null,
      }], orders: [],
    }));
    routes.set("POST /api/bookings/booking-1/action", () => { status = "dibatalkan"; return { ok: true }; });
    render(<TransactionsPanel />);
    expect(screen.getByText("Transaksi tidak dapat dihapus")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Batalkan sesi" }));
    expect((dialog().getByRole("button", { name: "Konfirmasi pembatalan" }) as HTMLButtonElement).disabled).toBe(true);
    reason();
    fireEvent.click(dialog().getByRole("button", { name: "Konfirmasi pembatalan" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Batalkan sesi" })).toBeNull());
    expect(called("POST /api/bookings/booking-1/action")[0].body).toEqual({ action: "cancel", reason: REASON });
    expect(screen.getByText(PROFILE.name)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hapus/ })).toBeNull();
  });
});

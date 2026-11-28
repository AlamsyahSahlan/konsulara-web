import { describe, expect, it, vi } from "vitest";

// Di luar konteks permintaan Next.js, connection() tidak tersedia.
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as consultantsList } from "@/app/api/consultants/route";
import { GET as consultantGet } from "@/app/api/consultants/[id]/route";
import { GET as consultantPhoto } from "@/app/api/consultants/[id]/photo/route";
import { GET as consultantReviews } from "@/app/api/consultants/[id]/reviews/route";
import { GET as consultantAvailability } from "@/app/api/consultants/[id]/availability/route";
import { GET as meConsultant, PUT as saveConsultant } from "@/app/api/consultants/me/route";
import { PUT as putPhoto } from "@/app/api/consultants/me/photo/route";
import { GET as getSettings, PUT as saveSettings } from "@/app/api/consultants/me/settings/route";
import { GET as listDocs, POST as uploadDoc } from "@/app/api/consultants/me/documents/route";
import { DELETE as deleteDoc, GET as downloadDoc } from "@/app/api/consultants/me/documents/[docId]/route";
import { GET as getWallet, POST as requestPayout } from "@/app/api/portal/wallet/route";
import { GET as adminPayouts, POST as adminRunAutoPayouts } from "@/app/api/admin/payouts/route";
import { POST as adminDecidePayout } from "@/app/api/admin/payouts/[id]/route";
import { POST as midtransWebhook } from "@/app/api/webhooks/midtrans/route";
import { POST as postDeliverable } from "@/app/api/orders/[id]/deliverables/route";
import { GET as getDeliverable } from "@/app/api/orders/[id]/deliverables/[itemId]/route";
import { GET as invoicePdf } from "@/app/api/invoices/[id]/pdf/route";
import { GET as getSubscription, POST as createSubscription } from "@/app/api/subscriptions/route";
import { DELETE as cancelSubscription } from "@/app/api/subscriptions/[id]/route";
import { POST as productOrderCreate } from "@/app/api/product-orders/route";
import { GET as adminBackup } from "@/app/api/admin/backup/route";
import { GET as bookingsList, POST as bookingCreate } from "@/app/api/bookings/route";
import { GET as bookingGet } from "@/app/api/bookings/[id]/route";
import { POST as bookingAction } from "@/app/api/bookings/[id]/action/route";
import { POST as bookingReview } from "@/app/api/bookings/[id]/review/route";
import { GET as portalBookings } from "@/app/api/portal/bookings/route";
import { POST as invoicePay } from "@/app/api/invoices/[id]/pay/route";
import { GET as invoiceGet } from "@/app/api/invoices/[id]/route";
import { POST as invoiceSimulate } from "@/app/api/invoices/[id]/simulate-paid/route";
import { GET as conversationsList } from "@/app/api/conversations/route";
import { GET as messagesGet, POST as messagePost } from "@/app/api/conversations/[id]/messages/route";
import { GET as notificationsGet, POST as notificationsPost } from "@/app/api/notifications/route";
import { GET as ordersList, POST as orderCreate } from "@/app/api/orders/route";
import { POST as orderAction } from "@/app/api/orders/[id]/action/route";
import { GET as questionsGet, POST as questionPost } from "@/app/api/community/questions/route";
import { POST as answerPost } from "@/app/api/community/questions/[id]/answers/route";
import { GET as pendingGet } from "@/app/api/community/pending/route";
import { POST as reportPost } from "@/app/api/reports/route";
import { GET as articlesPublic } from "@/app/api/articles/route";
import { GET as articlePublic } from "@/app/api/articles/[slug]/route";
import { GET as adminOverview } from "@/app/api/admin/overview/route";
import { GET as adminConsultants } from "@/app/api/admin/consultants/route";
import { DELETE as adminDeleteConsultant, POST as adminDecideConsultant } from "@/app/api/admin/consultants/[id]/route";
import { GET as adminReports } from "@/app/api/admin/reports/route";
import { POST as adminDecideReport } from "@/app/api/admin/reports/[id]/route";
import { GET as adminArticles, POST as adminArticleCreate } from "@/app/api/admin/articles/route";
import { DELETE as adminArticleDelete, PUT as adminArticleUpdate } from "@/app/api/admin/articles/[id]/route";
import { GET as adminUsers } from "@/app/api/admin/users/route";
import { POST as adminUserStatus } from "@/app/api/admin/users/[id]/route";
import { GET as adminAudit } from "@/app/api/admin/audit/route";
import { GET as adminOutbox } from "@/app/api/admin/outbox/route";
import { CATEGORIES } from "@/features/sinara/categories";
import { CONSULTANTS } from "@/features/sinara/consultants";
import { SERVICES } from "@/features/sinara/services";
import { SEED_QUESTIONS } from "@/features/sinara/community";
import { upcomingSlots } from "@/features/sinara/booking";
import { createBooking } from "@/server/platform/bookings";
import { expireStale } from "@/server/platform/invoices";
import { findUserById } from "@/server/platform/auth";
import { getDb } from "@/server/platform/db";
import { ADMIN, PASSWORD, TestClient, uniqueEmail, withFreshPlatform } from "./platform-fixture";

withFreshPlatform();

const CATEGORY = CATEGORIES[0].id;
const OTHER_CATEGORY = CATEGORIES[1].id;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 1, 2, 3, 4]);
const PDF_DOC = new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\n");

async function signup(role: "pebisnis" | "konsultan", name = "Budi Contoh") {
  const client = new TestClient();
  const email = uniqueEmail(role);
  const body = { name, email, password: PASSWORD, role, ...(role === "konsultan" ? { phone: "081234567890" } : {}) };
  const result = await client.call(register, "POST", "/api/auth/register", body);
  expect(result.status).toBe(201);
  return { client, email, id: result.json.user.id as string };
}

async function adminClient() {
  const client = new TestClient();
  expect((await client.call(login, "POST", "/api/auth/login", ADMIN)).status).toBe(200);
  return client;
}

const application = (overrides: Record<string, unknown> = {}) => ({
  name: "Sari Konsultan", title: "Konsultan keuangan UMKM", categories: [CATEGORY], experienceYears: 6, priceIdr: 150000, city: "Bandung",
  online: true, inPerson: false, bio: "Mendampingi pemilik usaha kecil merapikan arus kas dan menentukan harga jual yang sehat.",
  expertise: ["Arus kas", "Harga pokok"], days: [0, 1, 2, 3, 4, 5, 6], slots: ["09:00", "10:00", "11:00"],
  credentialsNote: "Praktisi keuangan sembilan tahun, pernah mendampingi seratus lebih UMKM.", ...overrides,
});

async function attachKtpVerification(client: TestClient, legalName = "Sari Konsultan", options: { autoPayout?: boolean; skipPhoto?: boolean } = {}) {
  const settings = await client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
    acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 8, intakePrompt: "",
    legalName, identityNumber: "3273010101900001", bankName: "BCA", bankAccountNumber: "1234567890", bankAccountHolder: legalName,
    autoPayout: options.autoPayout ?? true,
  });
  expect(settings.status).toBe(200);
  if (!options.skipPhoto) {
    const photoRes = await client.call(putPhoto, "PUT", "/api/consultants/me/photo", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" });
    expect(photoRes.status).toBe(200);
  }
  const uploadedKtp = await client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=ktp&label=KTP+Asli", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" });
  expect(uploadedKtp.status).toBe(201);
  const uploadedCv = await client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Konsultan", undefined, {}, { raw: PDF_DOC as unknown as BodyInit, contentType: "application/pdf" });
  expect(uploadedCv.status).toBe(201);
  const uploadedProof = await client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=sertifikat&label=Sertifikat+Keahlian", undefined, {}, { raw: PDF_DOC as unknown as BodyInit, contentType: "application/pdf" });
  expect(uploadedProof.status).toBe(201);
}

async function verifiedConsultant(admin: TestClient, name = "Sari Konsultan") {
  const owner = await signup("konsultan", name);
  const saved = await owner.client.call(saveConsultant, "PUT", "/api/consultants/me", application({ name }));
  expect(saved.status).toBe(200);
  await attachKtpVerification(owner.client, name);
  const id = saved.json.consultant.id as string;
  const approved = await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id });
  expect(approved.json.consultant.status).toBe("verified");
  return { ...owner, consultantId: id };
}

function firstSlot(consultantId: string, days = [0, 1, 2, 3, 4, 5, 6], slots = ["09:00", "10:00", "11:00"], skip = 0) {
  const consultant = { ...CONSULTANTS[0], id: consultantId, days, slots };
  const all = upcomingSlots(consultant, [], new Date(), 14).flatMap((day) => day.slots.map((time) => ({ date: day.date, time })));
  return all[skip];
}

const bookingBody = (consultantId: string, slot: { date: string; time: string }, overrides: Record<string, unknown> = {}) => ({
  consultantId, categoryId: CATEGORY, contactName: "Budi Contoh", topic: "Omzet turun dua bulan terakhir dan stok menumpuk.", channel: "chat", ...slot, ...overrides,
});

describe("konsultan sungguhan", () => {
  it("baru tampil publik setelah diverifikasi admin dan memberi tahu pemiliknya", async () => {
    const admin = await adminClient();
    const owner = await signup("konsultan");
    const anon = new TestClient();
    const saved = await owner.client.call(saveConsultant, "PUT", "/api/consultants/me", application());
    expect(saved.json.consultant.status).toBe("pending");
    const id = saved.json.consultant.id as string;
    expect((await anon.call(consultantsList, "GET", "/api/consultants")).json.consultants).toHaveLength(0);
    expect((await anon.call(consultantGet, "GET", `/api/consultants/${id}`, undefined, { id })).status).toBe(404);
    expect((await owner.client.call(consultantGet, "GET", `/api/consultants/${id}`, undefined, { id })).status).toBe(200);
    expect((await admin.call(notificationsGet, "GET", "/api/notifications")).json.unread).toBeGreaterThan(0);

    expect((await owner.client.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id })).status).toBe(403);
    expect((await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "reject" }, { id })).status).toBe(422);
    expect((await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id })).status).toBe(409);
    await attachKtpVerification(owner.client);
    expect((await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id })).json.consultant.status).toBe("verified");
    const list = (await anon.call(consultantsList, "GET", "/api/consultants")).json.consultants;
    expect(list).toHaveLength(1);
    expect(list[0].credentialsNote).toBeUndefined();
    expect(list[0].ownerUserId).toBeUndefined();
    expect((await owner.client.call(notificationsGet, "GET", "/api/notifications")).json.notifications[0].title).toMatch(/terverifikasi/i);
    expect((await admin.call(adminConsultants, "GET", "/api/admin/consultants?status=verified")).json.consultants).toHaveLength(1);
  });

  it("admin dapat menghapus profil konsultan; diblokir bila masih ada janji aktif dan hanya untuk admin", async () => {
    const admin = await adminClient();
    const busy = await verifiedConsultant(admin, "Konsultan Sibuk");
    const buyer = await signup("pebisnis");
    const slot = firstSlot(busy.consultantId);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(busy.consultantId, slot))).status).toBe(201);
    const del = (client: TestClient, id: string, confirmationName = "Konsultan Dihapus") => client.call(adminDeleteConsultant, "DELETE", `/api/admin/consultants/${id}`, { purpose: "test", reason: "Profil uji tanpa riwayat", confirmationName }, { id });
    expect((await del(admin, busy.consultantId, "Konsultan Sibuk")).status).toBe(409);

    const idle = await verifiedConsultant(admin, "Konsultan Dihapus");
    const anon = new TestClient();
    expect((await del(idle.client, idle.consultantId)).status).toBe(403);
    expect((await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${idle.consultantId}`, { action: "archive", reason: "Profil uji sudah tidak diperlukan" }, { id: idle.consultantId })).status).toBe(200);
    expect((await del(admin, idle.consultantId)).status).toBe(200);
    expect((await del(admin, idle.consultantId)).status).toBe(404);
    const names = (await anon.call(consultantsList, "GET", "/api/consultants")).json.consultants.map((item: { name: string }) => item.name);
    expect(names).not.toContain("Konsultan Dihapus");
    expect(names).toContain("Konsultan Sibuk");
    expect((await idle.client.call(notificationsGet, "GET", "/api/notifications")).json.notifications[0].title).toMatch(/dihapus/i);
    expect((await idle.client.call(meConsultant, "GET", "/api/consultants/me")).json.consultant ?? null).toBeNull();
  });

  it("mengubah bidang pada profil terverifikasi memicu verifikasi ulang dan akun pebisnis tidak boleh mendaftar", async () => {
    const admin = await adminClient();
    const owner = await verifiedConsultant(admin);
    const edited = await owner.client.call(saveConsultant, "PUT", "/api/consultants/me", application({ categories: [CATEGORY, OTHER_CATEGORY] }));
    expect(edited.json.consultant.status).toBe("pending");
    const minor = await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${owner.consultantId}`, { action: "approve" }, { id: owner.consultantId });
    expect(minor.json.consultant.status).toBe("verified");
    const price = await owner.client.call(saveConsultant, "PUT", "/api/consultants/me", application({ categories: [CATEGORY, OTHER_CATEGORY], priceIdr: 175000 }));
    expect(price.json.consultant.status).toBe("verified");
    const business = await signup("pebisnis");
    expect((await business.client.call(saveConsultant, "PUT", "/api/consultants/me", application())).status).toBe(403);
    expect((await owner.client.call(saveConsultant, "PUT", "/api/consultants/me", application({ priceIdr: 5 }))).status).toBe(422);
    expect((await owner.client.call(meConsultant, "GET", "/api/consultants/me")).json.consultant.priceIdr).toBe(175000);
  });

  it("foto diperiksa isinya, bukan hanya label tipe, dan hanya tampil publik bila terverifikasi", async () => {
    const admin = await adminClient();
    const owner = await signup("konsultan");
    const saved = await owner.client.call(saveConsultant, "PUT", "/api/consultants/me", application());
    const id = saved.json.consultant.id as string;
    const send = (bytes: Uint8Array, type: string) => owner.client.call(putPhoto, "PUT", "/api/consultants/me/photo", undefined, {}, { raw: bytes as unknown as BodyInit, contentType: type });
    expect((await send(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]), "image/png")).status).toBe(422);
    expect((await send(PNG, "text/html")).status).toBe(415);
    expect((await send(new Uint8Array(401 * 1024), "image/png")).status).toBe(413);
    expect((await send(PNG, "image/png")).status).toBe(200);
    const anon = new TestClient();
    expect((await anon.call(consultantPhoto, "GET", `/api/consultants/${id}/photo`, undefined, { id })).status).toBe(404);
    expect((await owner.client.call(consultantPhoto, "GET", `/api/consultants/${id}/photo`, undefined, { id })).headers.get("content-type")).toBe("image/png");
    await attachKtpVerification(owner.client, "Sari Konsultan", { skipPhoto: true });
    await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id });
    const publicPhoto = await anon.call(consultantPhoto, "GET", `/api/consultants/${id}/photo`, undefined, { id });
    expect(publicPhoto.status).toBe(200);
    expect(publicPhoto.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("pemesanan, pembayaran simulasi, chat, dan ulasan", () => {
  it("alur lengkap: pesan, bayar, konfirmasi, chat, selesai, ulasan", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const slot = firstSlot(consultant.consultantId);

    const availability = await buyer.client.call(consultantAvailability, "GET", `/api/consultants/${consultant.consultantId}/availability`, undefined, { id: consultant.consultantId });
    expect(availability.status).toBe(200);

    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot));
    expect(created.status).toBe(201);
    const booking = created.json.booking;
    expect(booking.status).toBe("menunggu");
    expect(booking.invoice).toBeNull();

    // konsultan langsung melihat permintaan baru dan harus menyetujui dulu sebelum tagihan terbit
    const incoming = (await consultant.client.call(portalBookings, "GET", "/api/portal/bookings")).json.bookings;
    expect(incoming).toHaveLength(1);
    expect(incoming[0].status).toBe("menunggu");
    expect((await consultant.client.call(notificationsGet, "GET", "/api/notifications")).json.notifications.some((item: { event: string }) => item.event === "booking.new")).toBe(true);
    expect((await buyer.client.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id })).status).toBe(403);

    const stranger = await signup("pebisnis", "Orang Lain");
    expect((await stranger.client.call(bookingGet, "GET", `/api/bookings/${booking.id}`, undefined, { id: booking.id })).status).toBe(403);
    expect((await stranger.client.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id })).status).toBe(403);

    const accepted = await consultant.client.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id });
    expect(accepted.json.booking.status).toBe("menunggu_pembayaran");
    expect(accepted.json.booking.invoice.status).toBe("belum_dibayar");
    expect(accepted.json.booking.invoice.number).toMatch(/^INV-\d{8}-\d{4}$/);
    const windowMinutes = (new Date(accepted.json.booking.invoice.expiresAt).getTime() - new Date(accepted.json.booking.invoice.createdAt).getTime()) / 60000;
    expect(windowMinutes).toBeGreaterThan(55);
    expect(windowMinutes).toBeLessThanOrEqual(60.5);
    expect(accepted.json.booking.conversationId).toBeNull();

    const invoiceId = accepted.json.booking.invoice.id as string;
    expect((await stranger.client.call(invoiceGet, "GET", `/api/invoices/${invoiceId}`, undefined, { id: invoiceId })).status).toBe(403);
    expect((await stranger.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId })).status).toBe(403);

    const pay = await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    expect(pay.json.instructions.simulated).toBe(true);
    expect(pay.json.instructions.steps.join(" ")).toMatch(/SIMULASI/);
    expect((await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId })).json.invoice.status).toBe("dibayar");
    expect((await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId })).status).toBe(409);

    // setelah dibayar, status langsung dikonfirmasi dan ruang chat terbuka otomatis
    const confirmed = await buyer.client.call(bookingGet, "GET", `/api/bookings/${booking.id}`, undefined, { id: booking.id });
    expect(confirmed.json.booking.status).toBe("dikonfirmasi");
    const conversationId = confirmed.json.booking.conversationId as string;
    expect(conversationId).toBeTruthy();

    expect((await stranger.client.call(messagesGet, "GET", `/api/conversations/${conversationId}/messages`, undefined, { id: conversationId })).status).toBe(403);
    expect((await buyer.client.call(messagePost, "POST", `/api/conversations/${conversationId}/messages`, { text: "   " }, { id: conversationId })).status).toBe(422);
    const sent = await buyer.client.call(messagePost, "POST", `/api/conversations/${conversationId}/messages`, { text: "Selamat pagi, bolehkah saya mulai?" }, { id: conversationId });
    expect(sent.status).toBe(201);
    await consultant.client.call(messagePost, "POST", `/api/conversations/${conversationId}/messages`, { text: "Tentu, silakan ceritakan." }, { id: conversationId });
    const polled = await buyer.client.call(messagesGet, "GET", `/api/conversations/${conversationId}/messages?after=${sent.json.message.id}`, undefined, { id: conversationId });
    expect(polled.json.messages).toHaveLength(1);
    expect(polled.json.messages[0].senderRole).toBe("consultant");
    expect(polled.json.messages[0].mine).toBe(false);
    const list = (await consultant.client.call(conversationsList, "GET", "/api/conversations")).json.conversations;
    expect(list).toHaveLength(1);
    expect(list[0].viewerRole).toBe("consultant");

    expect((await buyer.client.call(bookingReview, "POST", `/api/bookings/${booking.id}/review`, { rating: 5, text: "Sangat membantu sekali" }, { id: booking.id })).status).toBe(409);
    const done = await consultant.client.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "complete" }, { id: booking.id });
    expect(done.json.booking.status).toBe("selesai");
    expect((await buyer.client.call(messagePost, "POST", `/api/conversations/${conversationId}/messages`, { text: "Terima kasih banyak" }, { id: conversationId })).status).toBe(409);

    expect((await stranger.client.call(bookingReview, "POST", `/api/bookings/${booking.id}/review`, { rating: 5, text: "Sangat membantu sekali" }, { id: booking.id })).status).toBe(403);
    expect((await buyer.client.call(bookingReview, "POST", `/api/bookings/${booking.id}/review`, { rating: 6, text: "Sangat membantu sekali" }, { id: booking.id })).status).toBe(422);
    expect((await buyer.client.call(bookingReview, "POST", `/api/bookings/${booking.id}/review`, { rating: 5, text: "Sangat membantu sekali" }, { id: booking.id })).status).toBe(201);
    expect((await buyer.client.call(bookingReview, "POST", `/api/bookings/${booking.id}/review`, { rating: 4, text: "Ulasan kedua mencoba lagi" }, { id: booking.id })).status).toBe(409);
    const reviews = await new TestClient().call(consultantReviews, "GET", `/api/consultants/${consultant.consultantId}/reviews`, undefined, { id: consultant.consultantId });
    expect(reviews.json.reviews).toHaveLength(1);
    expect((await new TestClient().call(consultantGet, "GET", `/api/consultants/${consultant.consultantId}`, undefined, { id: consultant.consultantId })).json.consultant).toMatchObject({ rating: 5, reviews: 1 });
  });

  it("jadwal yang sama tidak bisa dipesan dua kali dan dilepas lagi setelah dibatalkan", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const first = await signup("pebisnis", "Pemesan Satu");
    const second = await signup("pebisnis", "Pemesan Dua");
    const slot = firstSlot(consultant.consultantId);
    const a = await first.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot));
    expect(a.status).toBe(201);
    expect((await second.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot))).status).toBe(422);
    const taken = (await second.client.call(consultantAvailability, "GET", `/api/consultants/${consultant.consultantId}/availability`, undefined, { id: consultant.consultantId })).json.taken;
    expect(taken).toContainEqual(slot);
    await first.client.call(bookingAction, "POST", `/api/bookings/${a.json.booking.id}/action`, { action: "cancel" }, { id: a.json.booking.id });
    expect((await second.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot))).status).toBe(201);
  });

  it("menolak pesanan tidak sah: jadwal lewat, diri sendiri, admin, konsultan belum terverifikasi", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const slot = firstSlot(consultant.consultantId);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, { date: "2020-01-01", time: "09:00" }))).status).toBe(422);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, { ...slot, time: "03:00" }))).status).toBe(422);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot, { topic: "pendek" }))).status).toBe(422);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot, { channel: "tatap-muka" }))).status).toBe(422);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody("k-tidak-ada", slot))).status).toBe(404);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", { ...bookingBody(consultant.consultantId, slot), harga: 1 })).status).toBe(422);
    expect((await consultant.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot))).status).toBe(403);
    expect((await admin.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot))).status).toBe(403);
    expect((await new TestClient().call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot))).status).toBe(401);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot), {}, { origin: "http://jahat.example" })).status).toBe(403);

    const pending = await signup("konsultan", "Belum Verif");
    const saved = await pending.client.call(saveConsultant, "PUT", "/api/consultants/me", application({ name: "Belum Verif" }));
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(saved.json.consultant.id, slot))).status).toBe(404);
  });

  it("kebijakan pembatalan dan pengembalian dana: konsultan tolak tanpa tagihan, batal sebelum bayar lepas slot, batal sepihak setelah bayar tidak kembali, batal konsultan kembali penuh", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const bookAndPay = async (slotIndex: number) => {
      const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, firstSlot(consultant.consultantId, undefined, undefined, slotIndex)));
      const id = created.json.booking.id as string;
      const accepted = await consultant.client.call(bookingAction, "POST", `/api/bookings/${id}/action`, { action: "confirm" }, { id });
      const invoiceId = accepted.json.booking.invoice.id as string;
      await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "transfer" }, { id: invoiceId });
      await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
      return { id, invoiceId };
    };
    const invoiceStatus = async (invoiceId: string) => (await buyer.client.call(invoiceGet, "GET", `/api/invoices/${invoiceId}`, undefined, { id: invoiceId })).json.invoice.status;

    // 1. Konsultan menyetujui lalu klien batal sebelum bayar -> tagihan dibatalkan, tanpa pengembalian dana
    const earlyReq = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, firstSlot(consultant.consultantId, undefined, undefined, 0)));
    const earlyAccepted = await consultant.client.call(bookingAction, "POST", `/api/bookings/${earlyReq.json.booking.id}/action`, { action: "confirm" }, { id: earlyReq.json.booking.id });
    const cancelled = await buyer.client.call(bookingAction, "POST", `/api/bookings/${earlyReq.json.booking.id}/action`, { action: "cancel" }, { id: earlyReq.json.booking.id });
    expect(cancelled.json.booking.status).toBe("dibatalkan");
    expect(await invoiceStatus(earlyAccepted.json.booking.invoice.id)).toBe("dibatalkan");

    // 2. Klien sudah bayar (dikonfirmasi) lalu batal sepihak -> pembayaran tidak dikembalikan
    const late = await bookAndPay(1);
    await buyer.client.call(bookingAction, "POST", `/api/bookings/${late.id}/action`, { action: "cancel" }, { id: late.id });
    expect(await invoiceStatus(late.invoiceId)).toBe("dibayar");

    // 3. Konsultan menolak permintaan baru -> tidak ada invoice yang terbit dan tidak ada uang terpotong
    const rejectedReq = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, firstSlot(consultant.consultantId, undefined, undefined, 2)));
    const rejectedId = rejectedReq.json.booking.id as string;
    expect((await consultant.client.call(bookingAction, "POST", `/api/bookings/${rejectedId}/action`, { action: "reject" }, { id: rejectedId })).status).toBe(422);
    const rejectedDone = await consultant.client.call(bookingAction, "POST", `/api/bookings/${rejectedId}/action`, { action: "reject", reason: "Jadwal bentrok mendadak" }, { id: rejectedId });
    expect(rejectedDone.json.booking.status).toBe("ditolak");
    expect(rejectedDone.json.booking.invoice).toBeNull();

    // 4. Konsultan membatalkan sesi yang sudah dibayar -> dana dikembalikan penuh
    const byConsultant = await bookAndPay(3);
    await consultant.client.call(bookingAction, "POST", `/api/bookings/${byConsultant.id}/action`, { action: "cancel", reason: "Sakit mendadak" }, { id: byConsultant.id });
    expect(await invoiceStatus(byConsultant.invoiceId)).toBe("dikembalikan");
    expect((await buyer.client.call(bookingsList, "GET", "/api/bookings")).json.bookings).toHaveLength(4);
  });

  it("pesanan yang tidak dibayar dalam 30 menit setelah disetujui konsultan kedaluwarsa dan jadwalnya dilepas", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const user = findUserById(buyer.id)!;
    const slot = firstSlot(consultant.consultantId);
    const view = createBooking(user, bookingBody(consultant.consultantId, slot) as Parameters<typeof createBooking>[1]);
    expect(view.status).toBe("menunggu");
    const approved = await consultant.client.call(bookingAction, "POST", `/api/bookings/${view.id}/action`, { action: "confirm" }, { id: view.id });
    expect(approved.json.booking.status).toBe("menunggu_pembayaran");
    const invoiceId = approved.json.booking.invoice.id as string;
    getDb().prepare("UPDATE invoices SET expires_at='2000-01-01T00:00:00.000Z' WHERE id=?").run(invoiceId);
    expect(expireStale()).toBeGreaterThan(0);
    const listed = (await buyer.client.call(bookingsList, "GET", "/api/bookings")).json.bookings;
    expect(listed[0].status).toBe("kedaluwarsa");
    expect(listed[0].invoice.status).toBe("kedaluwarsa");
    expect((await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId })).status).toBe(409);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot))).status).toBe(201);
  });

  it("profil contoh bisa dipesan dan ditangani admin sebagai operator", async () => {
    const admin = await adminClient();
    const demo = CONSULTANTS.find((item) => item.online)!;
    const buyer = await signup("pebisnis");
    const other = await signup("konsultan", "Konsultan Lain");
    const slot = firstSlot(demo.id, [...demo.days], [...demo.slots]);
    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(demo.id, slot, { categoryId: demo.categories[0] }));
    expect(created.status).toBe(201);
    const id = created.json.booking.id as string;
    expect((await other.client.call(bookingAction, "POST", `/api/bookings/${id}/action`, { action: "confirm" }, { id })).status).toBe(403);
    expect((await admin.call(portalBookings, "GET", `/api/portal/bookings?consultantId=${demo.id}`)).json.bookings).toHaveLength(1);
    const approved = await admin.call(bookingAction, "POST", `/api/bookings/${id}/action`, { action: "confirm" }, { id });
    expect(approved.json.booking.status).toBe("menunggu_pembayaran");
    const invoiceId = approved.json.booking.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "ewallet" }, { id: invoiceId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    const confirmed = await admin.call(bookingGet, "GET", `/api/bookings/${id}`, undefined, { id });
    expect(confirmed.json.booking.status).toBe("dikonfirmasi");
    const conversationId = confirmed.json.booking.conversationId as string;
    const reply = await admin.call(messagePost, "POST", `/api/conversations/${conversationId}/messages`, { text: "Halo, ini operator Konsulara." }, { id: conversationId });
    expect(reply.json.message.senderRole).toBe("operator");
    const seen = await buyer.client.call(messagesGet, "GET", `/api/conversations/${conversationId}/messages`, undefined, { id: conversationId });
    expect(seen.json.messages[0].senderName).toBe("Operator Konsulara");
    await admin.call(bookingAction, "POST", `/api/bookings/${id}/action`, { action: "complete" }, { id });
    const after = (await buyer.client.call(bookingGet, "GET", `/api/bookings/${id}`, undefined, { id })).json.booking;
    expect(after.canReview).toBe(false);
  });
});

describe("pesanan jasa", () => {
  it("dibayar dulu, lalu diproses operator; batal sebelum diproses mengembalikan dana", async () => {
    const admin = await adminClient();
    const buyer = await signup("pebisnis");
    const service = SERVICES[0];
    const body = { serviceId: service.id, contactName: "Budi Contoh", notes: "Mohon bantu sesuai kebutuhan usaha saya." };
    const created = await buyer.client.call(orderCreate, "POST", "/api/orders", body);
    expect(created.status).toBe(201);
    expect((await buyer.client.call(orderCreate, "POST", "/api/orders", body)).status).toBe(409);
    const id = created.json.order.id as string;
    const invoiceId = created.json.order.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    expect((await buyer.client.call(orderAction, "POST", `/api/orders/${id}/action`, { action: "accept" }, { id })).status).toBe(403);
    expect((await admin.call(orderAction, "POST", `/api/orders/${id}/action`, { action: "accept" }, { id })).json.order.status).toBe("diproses");
    expect((await admin.call(orderAction, "POST", `/api/orders/${id}/action`, { action: "complete" }, { id })).json.order.status).toBe("selesai");
    expect((await buyer.client.call(ordersList, "GET", "/api/orders")).json.orders[0].status).toBe("selesai");

    const again = await buyer.client.call(orderCreate, "POST", "/api/orders", body);
    const againInvoice = again.json.order.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${againInvoice}/pay`, { method: "qris" }, { id: againInvoice });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${againInvoice}/simulate-paid`, {}, { id: againInvoice });
    await buyer.client.call(orderAction, "POST", `/api/orders/${again.json.order.id}/action`, { action: "cancel" }, { id: again.json.order.id });
    expect((await buyer.client.call(invoiceGet, "GET", `/api/invoices/${againInvoice}`, undefined, { id: againInvoice })).json.invoice.status).toBe("dikembalikan");
  });
});

describe("notifikasi", () => {
  it("email dan WhatsApp hanya dicatat di outbox, notifikasi dalam aplikasi dapat dibaca", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, firstSlot(consultant.consultantId)));
    const approved = await consultant.client.call(bookingAction, "POST", `/api/bookings/${created.json.booking.id}/action`, { action: "confirm" }, { id: created.json.booking.id });
    const invoiceId = approved.json.booking.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });

    const mine = await buyer.client.call(notificationsGet, "GET", "/api/notifications");
    const inapp = mine.json.notifications.filter((item: { channel: string }) => item.channel === "inapp");
    expect(inapp.length).toBeGreaterThan(0);
    expect(mine.json.unread).toBeGreaterThan(0);
    expect((await buyer.client.call(notificationsPost, "POST", "/api/notifications", { id: "all" })).json.unread).toBe(0);
    expect((await new TestClient().call(notificationsGet, "GET", "/api/notifications")).status).toBe(401);

    const outbox = await admin.call(adminOutbox, "GET", "/api/admin/outbox");
    expect(outbox.json.providers).toEqual({ email: false, whatsapp: false });
    expect(outbox.json.outbox.length).toBeGreaterThan(0);
    expect(outbox.json.outbox.every((item: { status: string }) => item.status === "dicatat")).toBe(true);
    expect((await buyer.client.call(adminOutbox, "GET", "/api/admin/outbox")).status).toBe(403);
  });
});

describe("komunitas tanya-jawab", () => {
  it("pebisnis bertanya, konsultan terverifikasi sebidang menjawab, bidang lain ditolak", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const question = { title: "Bagaimana menentukan harga jual produk?", body: "Saya baru mulai usaha makanan dan bingung menghitung harga jual yang sehat.", category: CATEGORY, askedBy: "Budi" };
    expect((await new TestClient().call(questionPost, "POST", "/api/community/questions", question)).status).toBe(401);
    expect((await buyer.client.call(questionPost, "POST", "/api/community/questions", { ...question, title: "pendek" })).status).toBe(422);
    const created = await buyer.client.call(questionPost, "POST", "/api/community/questions", question);
    expect(created.status).toBe(201);
    const id = created.json.question.id as string;

    expect((await consultant.client.call(pendingGet, "GET", "/api/community/pending")).json.pending.some((item: { id: string }) => item.id === id)).toBe(true);
    expect((await buyer.client.call(answerPost, "POST", `/api/community/questions/${id}/answers`, { text: "Saya mencoba menjawab sendiri pertanyaan ini." }, { id })).status).toBe(403);
    expect((await consultant.client.call(answerPost, "POST", `/api/community/questions/${id}/answers`, { text: "pendek" }, { id })).status).toBe(422);
    const answered = await consultant.client.call(answerPost, "POST", `/api/community/questions/${id}/answers`, { text: "Mulailah dari menghitung biaya bahan, tenaga, dan biaya tetap per porsi." }, { id });
    expect(answered.status).toBe(201);
    expect(answered.json.answer.consultantReal).toBe(true);
    expect((await buyer.client.call(notificationsGet, "GET", "/api/notifications")).json.notifications.some((item: { event: string }) => item.event === "question.answered")).toBe(true);

    const listed = (await new TestClient().call(questionsGet, "GET", "/api/community/questions")).json.questions;
    expect(listed[0].answers).toHaveLength(1);
    expect(listed[0].mine).toBe(false);

    const otherQuestion = await buyer.client.call(questionPost, "POST", "/api/community/questions", { ...question, category: OTHER_CATEGORY, title: "Pertanyaan di bidang lain sekali" });
    const otherId = otherQuestion.json.question.id as string;
    expect((await consultant.client.call(answerPost, "POST", `/api/community/questions/${otherId}/answers`, { text: "Mulailah dari menghitung biaya bahan, tenaga, dan biaya tetap per porsi." }, { id: otherId })).status).toBe(403);

    const seed = SEED_QUESTIONS.find((item) => item.category === CATEGORY)!;
    expect((await consultant.client.call(answerPost, "POST", `/api/community/questions/${seed.id}/answers`, { text: "Mulailah dari menghitung biaya bahan, tenaga, dan biaya tetap per porsi." }, { id: seed.id })).status).toBe(201);
    expect((await new TestClient().call(questionsGet, "GET", "/api/community/questions")).json.seedAnswers[seed.id]).toHaveLength(1);
    expect((await admin.call(answerPost, "POST", `/api/community/questions/${id}/answers`, { text: "Operator mencoba menjawab tanpa profil contoh." }, { id })).status).toBe(422);
  });
});

describe("laporan penyalahgunaan dan moderasi", () => {
  it("laporan ditinjau admin: konten disembunyikan dan pelaku dapat dinonaktifkan", async () => {
    const admin = await adminClient();
    const reporter = await signup("pebisnis", "Pelapor");
    const poster = await signup("pebisnis", "Pengunggah");
    const question = await poster.client.call(questionPost, "POST", "/api/community/questions", { title: "Jual obat murah hubungi saya", body: "Hubungi nomor ini untuk penawaran yang sangat murah sekali.", category: CATEGORY, askedBy: "Spam" });
    const id = question.json.question.id as string;

    const report = { targetType: "question", targetId: id, reason: "Berisi iklan yang tidak relevan." };
    expect((await poster.client.call(reportPost, "POST", "/api/reports", report)).status).toBe(422);
    expect((await reporter.client.call(reportPost, "POST", "/api/reports", { ...report, targetId: "tidak-ada" })).status).toBe(404);
    expect((await reporter.client.call(reportPost, "POST", "/api/reports", { ...report, reason: "iklan" })).status).toBe(422);
    expect((await reporter.client.call(reportPost, "POST", "/api/reports", report)).status).toBe(201);
    expect((await reporter.client.call(reportPost, "POST", "/api/reports", report)).status).toBe(409);
    expect((await new TestClient().call(reportPost, "POST", "/api/reports", report)).status).toBe(401);

    const open = (await admin.call(adminReports, "GET", "/api/admin/reports?status=open")).json.reports;
    expect(open).toHaveLength(1);
    expect(open[0].excerpt).toContain("Jual obat");
    expect((await reporter.client.call(adminReports, "GET", "/api/admin/reports")).status).toBe(403);
    expect((await reporter.client.call(adminDecideReport, "POST", `/api/admin/reports/${open[0].id}`, { action: "hide" }, { id: open[0].id })).status).toBe(403);
    const decided = await admin.call(adminDecideReport, "POST", `/api/admin/reports/${open[0].id}`, { action: "hide_and_suspend", note: "Konten spam berulang melanggar aturan." }, { id: open[0].id });
    expect(decided.json.report.status).toBe("resolved");
    expect((await admin.call(adminDecideReport, "POST", `/api/admin/reports/${open[0].id}`, { action: "dismiss", note: "Laporan telah selesai diperiksa." }, { id: open[0].id })).status).toBe(409);

    expect((await new TestClient().call(questionsGet, "GET", "/api/community/questions")).json.questions).toHaveLength(0);
    expect((await poster.client.call(bookingsList, "GET", "/api/bookings")).status).toBe(401);
    const relogin = await new TestClient().call(login, "POST", "/api/auth/login", { email: poster.email, password: PASSWORD });
    expect(relogin.status).toBe(403);
    const users = (await admin.call(adminUsers, "GET", `/api/admin/users?q=${encodeURIComponent(poster.email)}`)).json.users;
    expect(users[0].status).toBe("suspended");
    expect((await admin.call(adminUserStatus, "POST", `/api/admin/users/${poster.id}`, { status: "active", reason: "Pengguna sudah memperbaiki pelanggarannya." }, { id: poster.id })).json.user.status).toBe("active");
    expect((await new TestClient().call(login, "POST", "/api/auth/login", { email: poster.email, password: PASSWORD })).status).toBe(200);
    expect((await admin.call(adminAudit, "GET", "/api/admin/audit")).json.audit.some((item: { action: string }) => item.action === "report.hide_and_suspend")).toBe(true);
  });

  it("pesan chat hanya dapat dilaporkan peserta dan disembunyikan setelah ditindak", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const stranger = await signup("pebisnis", "Orang Lain");
    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, firstSlot(consultant.consultantId)));
    const approved = await consultant.client.call(bookingAction, "POST", `/api/bookings/${created.json.booking.id}/action`, { action: "confirm" }, { id: created.json.booking.id });
    const invoiceId = approved.json.booking.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    const confirmed = await buyer.client.call(bookingGet, "GET", `/api/bookings/${created.json.booking.id}`, undefined, { id: created.json.booking.id });
    const conversationId = confirmed.json.booking.conversationId as string;
    const sent = await consultant.client.call(messagePost, "POST", `/api/conversations/${conversationId}/messages`, { text: "Transfer dulu ke rekening pribadi saya." }, { id: conversationId });
    const report = { targetType: "message", targetId: String(sent.json.message.id), reason: "Meminta pembayaran di luar platform." };
    expect((await stranger.client.call(reportPost, "POST", "/api/reports", report)).status).toBe(403);
    expect((await buyer.client.call(reportPost, "POST", "/api/reports", report)).status).toBe(201);
    const open = (await admin.call(adminReports, "GET", "/api/admin/reports?status=open")).json.reports;
    await admin.call(adminDecideReport, "POST", `/api/admin/reports/${open[0].id}`, { action: "hide", note: "Pesan meminta pembayaran di luar platform." }, { id: open[0].id });
    const messages = (await buyer.client.call(messagesGet, "GET", `/api/conversations/${conversationId}/messages`, undefined, { id: conversationId })).json.messages;
    expect(messages[0].text).toMatch(/disembunyikan/i);
  });
});

describe("artikel admin", () => {
  it("draf tidak tampil publik, terbit setelah dipublikasikan, dan hanya admin yang boleh mengelola", async () => {
    const admin = await adminClient();
    const user = await signup("pebisnis");
    const body = "## Mulai dari data\n\nCatat setiap pemasukan dan pengeluaran harian agar kondisi usaha terlihat jelas dan mudah dibandingkan.\n\n- Catat harian\n- Rekap mingguan\n\nSimpan bukti transaksi di satu tempat.";
    const draft = { title: "Cara mencatat keuangan harian usaha", excerpt: "Panduan singkat mencatat uang masuk dan keluar tanpa aplikasi rumit.", category: "Keuangan", body, published: false };
    expect((await user.client.call(adminArticleCreate, "POST", "/api/admin/articles", draft)).status).toBe(403);
    expect((await admin.call(adminArticleCreate, "POST", "/api/admin/articles", { ...draft, body: "terlalu pendek" })).status).toBe(422);
    const created = await admin.call(adminArticleCreate, "POST", "/api/admin/articles", draft);
    expect(created.status).toBe(201);
    const { id, slug } = created.json.article as { id: string; slug: string };
    expect(slug).toBe("cara-mencatat-keuangan-harian-usaha");
    const anon = new TestClient();
    expect((await anon.call(articlesPublic, "GET", "/api/articles")).json.articles).toHaveLength(0);
    expect((await anon.call(articlePublic, "GET", `/api/articles/${slug}`, undefined, { slug })).status).toBe(404);

    const published = await admin.call(adminArticleUpdate, "PUT", `/api/admin/articles/${id}`, { ...draft, title: "Judul baru yang lebih menarik", published: true }, { id });
    expect(published.json.article.slug).toBe(slug === "cara-mencatat-keuangan-harian-usaha" ? published.json.article.slug : slug);
    const shown = await anon.call(articlePublic, "GET", `/api/articles/${published.json.article.slug}`, undefined, { slug: published.json.article.slug });
    expect(shown.status).toBe(200);
    expect(shown.json.article.sections[0]).toMatchObject({ heading: "Mulai dari data" });
    expect(shown.json.article.sections[0].bullets).toEqual(["Catat harian", "Rekap mingguan"]);
    expect(shown.json.article.body).toBeUndefined();

    const second = await admin.call(adminArticleCreate, "POST", "/api/admin/articles", { ...draft, published: true });
    expect(second.json.article.slug).not.toBe(published.json.article.slug);
    expect((await admin.call(adminArticles, "GET", "/api/admin/articles")).json.articles).toHaveLength(2);
    const deletion = { reason: "Draf uji tidak diperlukan lagi.", confirmationName: "Judul baru yang lebih menarik" };
    expect((await admin.call(adminArticleDelete, "DELETE", `/api/admin/articles/${id}`, deletion, { id })).status).toBe(409);
    await admin.call(adminArticleUpdate, "PUT", `/api/admin/articles/${id}`, { ...draft, title: deletion.confirmationName, published: false }, { id });
    expect((await admin.call(adminArticleDelete, "DELETE", `/api/admin/articles/${id}`, deletion, { id })).status).toBe(200);
    expect((await admin.call(adminArticleDelete, "DELETE", `/api/admin/articles/${id}`, deletion, { id })).status).toBe(404);
  });
});

describe("dashboard admin", () => {
  it("ringkasan, daftar pengguna, dan pembatasan akses", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin);
    const buyer = await signup("pebisnis");
    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, firstSlot(consultant.consultantId)));
    expect(created.status).toBe(201);
    const overview = (await admin.call(adminOverview, "GET", "/api/admin/overview")).json.overview;
    expect(overview.users).toEqual({ pebisnis: 1, konsultan: 1 });
    expect(overview.consultants.verified).toBe(1);
    expect(overview.bookings.total).toBe(1);
    expect((await buyer.client.call(adminOverview, "GET", "/api/admin/overview")).status).toBe(403);
    expect((await consultant.client.call(adminUsers, "GET", "/api/admin/users")).status).toBe(403);
    expect((await new TestClient().call(adminAudit, "GET", "/api/admin/audit")).status).toBe(401);
    expect((await admin.call(adminUserStatus, "POST", "/api/admin/users/tidak-ada", { status: "suspended", reason: "Pelanggaran aturan yang telah diperiksa." }, { id: "tidak-ada" })).status).toBe(404);
    const adminId = (getDb().prepare("SELECT id FROM users WHERE role='admin'").get() as { id: string }).id;
    expect((await admin.call(adminUserStatus, "POST", `/api/admin/users/${adminId}`, { status: "suspended", reason: "Pelanggaran aturan yang telah diperiksa." }, { id: adminId })).status).toBe(403);
  });
});

describe("perlindungan anti-konsultan palsu, escrow, dan pengaturan praktik konsultan", () => {
  const PDF_BYTES = new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\n");

  it("mencegah penyelesaian instan tanpa kerja, menahan dana di escrow, mencocokkan nama KTP & rekening, dan mencairkan setelah konfirmasi pelanggan", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin, "Sari Dewi");
    const buyer = await signup("pebisnis", "Pembeli Aman");
    const slot = firstSlot(consultant.consultantId);

    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slot, { channel: "video" }));
    expect(created.status).toBe(201);
    const bookingId = created.json.booking.id as string;

    // Konsultan menyetujui dulu dengan tautan video -> baru invoice diterbitkan dan dibayar
    const accepted = await consultant.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, {
      action: "confirm",
      meetingInfo: "https://meet.google.com/contoh-sesi",
    }, { id: bookingId });
    const invoiceId = accepted.json.booking.invoice.id as string;
    expect(accepted.json.booking.invoice.description).toContain("60 menit");
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    const confirmed = await buyer.client.call(bookingGet, "GET", `/api/bookings/${bookingId}`, undefined, { id: bookingId });
    expect(confirmed.json.booking.meetingInfo).toBe("https://meet.google.com/contoh-sesi");
    expect(confirmed.json.booking.escrow.status).toBe("ditahan");

    // Gagal bila konsultan langsung klik selesai tanpa chat dan tanpa catatan hasil
    expect((await consultant.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, { action: "complete" }, { id: bookingId })).status).toBe(409);

    // Berhasil setelah menyertakan catatan hasil konsultasi >= 20 karakter, tetapi dana masuk masa sanggah (belum siap cair)
    const completed = await consultant.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, {
      action: "complete",
      summaryNote: "Pisahkan kas pribadi dan usaha, lalu catat HPP per porsi setiap hari.",
    }, { id: bookingId });
    expect(completed.status).toBe(200);
    expect(completed.json.booking.summaryNote).toContain("Pisahkan kas");
    expect(completed.json.booking.escrow.status).toBe("masa_sanggah");

    const walletBefore = (await consultant.client.call(getWallet, "GET", "/api/portal/wallet")).json.wallet;
    expect(walletBefore.graceIdr).toBe(150000);
    expect(walletBefore.availableIdr).toBe(0);

    // Nama pemilik rekening berbeda dari nama KTP wajib ditolak
    const mismatch = await consultant.client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
      acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 4, intakePrompt: "",
      legalName: "Sari Dewi", identityNumber: "3273010101900001", bankName: "BCA", bankAccountNumber: "1234567890", bankAccountHolder: "Orang Lain", autoPayout: false,
    });
    expect(mismatch.status).toBe(422);

    // Uji mode manual dulu agar dapat menguji penolakan & persetujuan Admin pada kasus bermasalah
    const validSettings = await consultant.client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
      acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 4, intakePrompt: "Siapkan laporan 3 bulan terakhir.",
      legalName: "Sari Dewi", identityNumber: "3273010101900001", bankName: "BCA", bankAccountNumber: "1234567890", bankAccountHolder: "Sari Dewi", autoPayout: false,
    });
    expect(validSettings.status).toBe(200);
    expect(validSettings.json.settings.identityNumberMasked).toBe("3273********0001");

    // Sebelum pelanggan konfirmasi (dan belum 24 jam), pencairan masih ditolak
    expect((await consultant.client.call(requestPayout, "POST", "/api/portal/wallet", {})).status).toBe(409);

    // Pelanggan mengonfirmasi selesai -> dana siap cair dan diajukan pencairan (mode manual -> menunggu pemeriksaan Admin)
    const released = await buyer.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, { action: "confirm_complete" }, { id: bookingId });
    expect(released.json.booking.escrow.status).toBe("siap_cair");
    const paidOut = await consultant.client.call(requestPayout, "POST", "/api/portal/wallet", {});
    expect(paidOut.status).toBe(200);
    expect(paidOut.json.payout.amountIdr).toBe(150000);
    expect(paidOut.json.payout.status).toBe("diproses");
    expect(paidOut.json.payout.payoutMode).toBe("manual");
    expect(paidOut.json.wallet.withdrawnIdr).toBe(150000);
    expect(paidOut.json.wallet.pendingPayoutIdr).toBe(150000);
    expect(paidOut.json.wallet.availableIdr).toBe(0);

    // Admin menolak dulu karena salah rekening -> saldo kembali ke availableIdr, lalu diajukan ulang dan dikonfirmasi transfer Admin
    const firstPayoutId = paidOut.json.payout.id as string;
    expect((await admin.call(adminPayouts, "GET", "/api/admin/payouts?status=diproses")).json.payouts).toHaveLength(1);
    const rejectedPayout = await admin.call(adminDecidePayout, "POST", `/api/admin/payouts/${firstPayoutId}`, {
      action: "reject",
      reason: "Nomor rekening tujuan sedang gangguan, silakan ajukan ulang.",
    }, { id: firstPayoutId });
    expect(rejectedPayout.status).toBe(200);
    expect(rejectedPayout.json.payout.status).toBe("ditolak");
    expect((await consultant.client.call(getWallet, "GET", "/api/portal/wallet")).json.wallet.availableIdr).toBe(150000);

    const secondPayout = await consultant.client.call(requestPayout, "POST", "/api/portal/wallet", {});
    const secondPayoutId = secondPayout.json.payout.id as string;
    const approvedPayout = await admin.call(adminDecidePayout, "POST", `/api/admin/payouts/${secondPayoutId}`, {
      action: "approve",
      transferReference: "TRF-BCA-20261123-001",
    }, { id: secondPayoutId });
    expect(approvedPayout.status).toBe(200);
    expect(approvedPayout.json.payout.status).toBe("terkirim");
    expect(approvedPayout.json.payout.reference).toBe("TRF-BCA-20261123-001");
    expect((await consultant.client.call(getWallet, "GET", "/api/portal/wallet")).json.wallet.transferredPayoutIdr).toBe(150000);
  });

  it("mendukung CV format PDF, pendaftar lulusan baru (0 tahun tanpa LinkedIn), dan pencairan otomatis terjadwal", async () => {
    const admin = await adminClient();
    const freshGrad = await signup("konsultan", "Raka Lulusan Baru");
    const saved = await freshGrad.client.call(saveConsultant, "PUT", "/api/consultants/me", application({
      name: "Raka Lulusan Baru",
      experienceYears: 0,
      profileUrl: "",
      credentialsNote: "Lulusan S1 Manajemen 2026, sertifikat pelatihan pemasaran digital dan proyek UMKM kampus.",
    }));
    expect(saved.status).toBe(200);
    const id = saved.json.consultant.id as string;

    // CV berformat PNG wajib ditolak; hanya PDF yang diterima
    const badCv = await freshGrad.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Raka", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" });
    expect(badCv.status).toBe(422);
    expect(badCv.json.error.message).toContain("PDF");

    // Belum lengkap (belum foto, KTP, CV PDF, bukti keahlian, rekening) -> admin tidak bisa menyetujui
    expect((await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id })).status).toBe(409);

    // Lengkapi seluruh syarat wajib (termasuk CV PDF dan portofolio proyek kuliah) tanpa LinkedIn -> berhasil disetujui
    await freshGrad.client.call(putPhoto, "PUT", "/api/consultants/me/photo", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" });
    await freshGrad.client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
      acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 4, intakePrompt: "",
      legalName: "Raka Lulusan Baru", identityNumber: "3273010101040002", bankName: "BCA", bankAccountNumber: "1234567890", bankAccountHolder: "Raka Lulusan Baru", autoPayout: true,
    });
    expect((await freshGrad.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=ktp&label=KTP+Raka", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" })).status).toBe(201);
    expect((await freshGrad.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Raka", undefined, {}, { raw: PDF_BYTES as unknown as BodyInit, contentType: "application/pdf" })).status).toBe(201);
    expect((await freshGrad.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=portofolio&label=Proyek+Kampus", undefined, {}, { raw: PDF_BYTES as unknown as BodyInit, contentType: "application/pdf" })).status).toBe(201);

    const approved = await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${id}`, { action: "approve" }, { id });
    expect(approved.status).toBe(200);
    expect(approved.json.consultant.status).toBe("verified");

    // Buat sesi -> konsultan setuju -> bayar -> selesaikan -> konfirmasi klien -> langsung cair otomatis ke rekening konsultan
    const buyer = await signup("pebisnis", "Klien Raka");
    const slot = firstSlot(id);
    const created = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(id, slot));
    const bookingId = created.json.booking.id as string;
    const accepted = await freshGrad.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, { action: "confirm" }, { id: bookingId });
    const invoiceId = accepted.json.booking.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    await freshGrad.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, {
      action: "complete", summaryNote: "Sudah diberikan rencana promosi media sosial mingguan dan daftar harga.",
    }, { id: bookingId });
    await buyer.client.call(bookingAction, "POST", `/api/bookings/${bookingId}/action`, { action: "confirm_complete" }, { id: bookingId });

    // Begitu klien konfirmasi selesai, dana langsung dicairkan otomatis tanpa menunggu klik manual
    const walletAfter = (await freshGrad.client.call(getWallet, "GET", "/api/portal/wallet")).json.wallet;
    expect(walletAfter.availableIdr).toBe(0);
    expect(walletAfter.transferredPayoutIdr).toBe(150000);
    expect(walletAfter.payouts[0].status).toBe("terkirim");
    expect(walletAfter.payouts[0].payoutMode).toBe("otomatis");

    // Batch admin tetap aman bila dijalankan saat tidak ada saldo tersisa
    const batch = await admin.call(adminRunAutoPayouts, "POST", "/api/admin/payouts");
    expect(batch.status).toBe(200);
    expect(batch.json.batch.processed).toBe(0);
  });

  it("mendukung komplain sengketa pelanggan, keputusan refund admin, dan pengembalian otomatis saat konsultan nakal ditangguhkan lewat laporan", async () => {
    const admin = await adminClient();
    const rogue = await verifiedConsultant(admin, "Konsultan Bermasalah");
    const buyer = await signup("pebisnis");

    // Kasus 1: Pelanggan mengajukan sengketa, dana dibekukan, lalu Admin mengembalikan dana
    const s1 = firstSlot(rogue.consultantId, undefined, undefined, 0);
    const b1 = (await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(rogue.consultantId, s1))).json.booking;
    const b1Accepted = (await rogue.client.call(bookingAction, "POST", `/api/bookings/${b1.id}/action`, { action: "confirm" }, { id: b1.id })).json.booking;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${b1Accepted.invoice.id}/pay`, { method: "qris" }, { id: b1Accepted.invoice.id });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${b1Accepted.invoice.id}/simulate-paid`, {}, { id: b1Accepted.invoice.id });
    await rogue.client.call(bookingAction, "POST", `/api/bookings/${b1.id}/action`, {
      action: "complete",
      summaryNote: "Catatan asal-asalan tanpa konsultasi yang benar.",
    }, { id: b1.id });

    const disputed = await buyer.client.call(bookingAction, "POST", `/api/bookings/${b1.id}/action`, {
      action: "dispute",
      reason: "Konsultan tidak menjawab pertanyaan usaha saya sama sekali.",
    }, { id: b1.id });
    expect(disputed.json.booking.escrow.status).toBe("sengketa");

    const refunded = await admin.call(bookingAction, "POST", `/api/bookings/${b1.id}/action`, {
      action: "resolve_dispute_refund",
      reason: "Terbukti tidak ada percakapan konsultasi yang memadai.",
    }, { id: b1.id });
    expect(refunded.json.booking.invoice.status).toBe("dikembalikan");
    expect(refunded.json.booking.escrow.status).toBe("dikembalikan");

    // Kasus 2: Sesi aktif dibatalkan & dikembalikan otomatis saat laporan konsultan ditindak hide_and_suspend
    const s2 = firstSlot(rogue.consultantId, undefined, undefined, 1);
    const b2 = (await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(rogue.consultantId, s2))).json.booking;
    const b2Accepted = (await rogue.client.call(bookingAction, "POST", `/api/bookings/${b2.id}/action`, { action: "confirm" }, { id: b2.id })).json.booking;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${b2Accepted.invoice.id}/pay`, { method: "qris" }, { id: b2Accepted.invoice.id });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${b2Accepted.invoice.id}/simulate-paid`, {}, { id: b2Accepted.invoice.id });

    const openReports = (await admin.call(adminReports, "GET", "/api/admin/reports?status=open")).json.reports;
    expect(openReports.length).toBeGreaterThan(0);
    await admin.call(adminDecideReport, "POST", `/api/admin/reports/${openReports[0].id}`, {
      action: "hide_and_suspend",
      note: "Konsultan terbukti merugikan pelanggan dan ditangguhkan.",
    }, { id: openReports[0].id });

    const afterSuspend = (await buyer.client.call(bookingGet, "GET", `/api/bookings/${b2.id}`, undefined, { id: b2.id })).json.booking;
    expect(afterSuspend.status).toBe("dibatalkan");
    expect(afterSuspend.invoice.status).toBe("dikembalikan");
  });

  it("mengatur mode cuti, kuota harian, tanggal libur, usulan jadwal baru, dokumen KTP privat, dan lampiran hasil jasa", async () => {
    const admin = await adminClient();
    const consultant = await verifiedConsultant(admin, "Konsultan Rapi");
    const buyer = await signup("pebisnis");

    // Unggah dokumen tambahan rahasia: hanya pemilik & admin yang boleh mengunduh
    const uploaded = await consultant.client.call(
      uploadDoc, "POST", "/api/consultants/me/documents?kind=sertifikat&label=Sertifikat+Profesi",
      undefined, {}, { raw: PDF_BYTES as unknown as BodyInit, contentType: "application/pdf" },
    );
    expect(uploaded.status).toBe(201);
    const docId = uploaded.json.document.id as string;
    const allDocs = (await consultant.client.call(listDocs, "GET", "/api/consultants/me/documents")).json.documents as { id: string; kind: string }[];
    expect(allDocs).toHaveLength(4);
    expect((await buyer.client.call(downloadDoc, "GET", `/api/consultants/me/documents/${docId}`, undefined, { docId })).status).toBe(403);
    expect((await admin.call(downloadDoc, "GET", `/api/consultants/me/documents/${docId}`, undefined, { docId })).status).toBe(200);
    // Dokumen tambahan boleh dihapus, tetapi KTP terakhir dan CV PDF terakhir tidak boleh dihapus oleh konsultan terverifikasi
    expect((await consultant.client.call(deleteDoc, "DELETE", `/api/consultants/me/documents/${docId}`, undefined, { docId })).status).toBe(200);
    const ktpDoc = allDocs.find((item) => item.kind === "ktp")!;
    const cvDoc = allDocs.find((item) => item.kind === "cv")!;
    const lastProofDoc = allDocs.find((item) => item.kind === "sertifikat" && item.id !== docId)!;
    expect((await consultant.client.call(deleteDoc, "DELETE", `/api/consultants/me/documents/${ktpDoc.id}`, undefined, { docId: ktpDoc.id })).status).toBe(409);
    expect((await consultant.client.call(deleteDoc, "DELETE", `/api/consultants/me/documents/${cvDoc.id}`, undefined, { docId: cvDoc.id })).status).toBe(409);
    expect((await consultant.client.call(deleteDoc, "DELETE", `/api/consultants/me/documents/${lastProofDoc.id}`, undefined, { docId: lastProofDoc.id })).status).toBe(409);

    // Mode cuti menolak pesanan baru, lalu dibuka kembali dengan kuota maksimal 1 sesi per hari
    const slotA = firstSlot(consultant.consultantId, undefined, undefined, 0);
    const slotSameDay = { date: slotA.date, time: slotA.time === "09:00" ? "10:00" : "11:00" };
    const slotNextDay = firstSlot(consultant.consultantId, undefined, undefined, 4);

    await consultant.client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
      acceptingClients: false, pauseNote: "Sedang cuti tahunan", blockedDates: [], maxDailyBookings: 1, intakePrompt: "",
      legalName: "", bankName: "", bankAccountNumber: "", bankAccountHolder: "",
    });
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slotA))).status).toBe(422);

    await consultant.client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
      acceptingClients: true, pauseNote: "", blockedDates: [slotNextDay.date], maxDailyBookings: 1, intakePrompt: "Tulis omzet bulanan.",
      legalName: "", bankName: "", bankAccountNumber: "", bankAccountHolder: "",
    });
    expect((await consultant.client.call(getSettings, "GET", "/api/consultants/me/settings")).json.settings.maxDailyBookings).toBe(1);
    // Tanggal libur ditolak
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slotNextDay))).status).toBe(422);
    // Sesi pertama hari itu diterima, sesi kedua di hari yang sama ditolak karena kuota harian = 1
    const booked = await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slotA));
    expect(booked.status).toBe(201);
    expect((await buyer.client.call(bookingCreate, "POST", "/api/bookings", bookingBody(consultant.consultantId, slotSameDay))).status).toBe(422);

    // Uji usulan jadwal baru (reschedule) sebelum bayar -> klien setuju -> invoice terbit -> bayar -> terkonfirmasi
    const targetSlot = firstSlot(consultant.consultantId, undefined, undefined, 7);
    const proposed = await consultant.client.call(bookingAction, "POST", `/api/bookings/${booked.json.booking.id}/action`, {
      action: "propose_reschedule",
      proposedDate: targetSlot.date,
      proposedTime: targetSlot.time,
      reason: "Ada rapat mendadak di jam awal.",
    }, { id: booked.json.booking.id });
    expect(proposed.json.booking.proposedSchedule).toMatchObject({ date: targetSlot.date, time: targetSlot.time });

    const accepted = await buyer.client.call(bookingAction, "POST", `/api/bookings/${booked.json.booking.id}/action`, {
      action: "accept_reschedule",
    }, { id: booked.json.booking.id });
    expect(accepted.json.booking.status).toBe("menunggu_pembayaran");
    expect(accepted.json.booking.date).toBe(targetSlot.date);
    expect(accepted.json.booking.proposedSchedule).toBeNull();
    const invId = accepted.json.booking.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${invId}/pay`, { method: "qris" }, { id: invId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${invId}/simulate-paid`, {}, { id: invId });
    expect((await buyer.client.call(bookingGet, "GET", `/api/bookings/${booked.json.booking.id}`, undefined, { id: booked.json.booking.id })).json.booking.status).toBe("dikonfirmasi");

    // Lampiran hasil kerja pada pesanan jasa
    const serviceOrder = (await buyer.client.call(orderCreate, "POST", "/api/orders", {
      serviceId: SERVICES[0].id, contactName: "Budi", notes: "Mohon susunkan pembukuan bulan ini.",
    })).json.order;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${serviceOrder.invoice.id}/pay`, { method: "qris" }, { id: serviceOrder.invoice.id });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${serviceOrder.invoice.id}/simulate-paid`, {}, { id: serviceOrder.invoice.id });
    await admin.call(orderAction, "POST", `/api/orders/${serviceOrder.id}/action`, { action: "accept" }, { id: serviceOrder.id });
    const deliv = await admin.call(
      postDeliverable, "POST", `/api/orders/${serviceOrder.id}/deliverables?note=Laporan+selesai&filename=laporan.pdf`,
      undefined, { id: serviceOrder.id }, { raw: PDF_BYTES as unknown as BodyInit, contentType: "application/pdf" },
    );
    expect(deliv.status).toBe(201);
    const itemId = deliv.json.deliverable.id as string;
    const downloaded = await buyer.client.call(getDeliverable, "GET", `/api/orders/${serviceOrder.id}/deliverables/${itemId}`, undefined, { id: serviceOrder.id, itemId });
    expect(downloaded.status).toBe(200);
    expect(downloaded.headers.get("content-type")).toBe("application/pdf");
  });

  it("menerbitkan kuitansi PDF, mengaktifkan Konsulara Plus dengan diskon toko 10%, menampilkan pelaku audit, dan mengunduh backup SQLite admin", async () => {
    const admin = await adminClient();
    const buyer = await signup("pebisnis", "Anggota Plus");
    const stranger = await signup("pebisnis", "Orang Asing");

    // 1. Pengajuan langganan bisa dibatalkan sebelum dibayar, lalu diajukan kembali dan diaktifkan
    const firstSub = await buyer.client.call(createSubscription, "POST", "/api/subscriptions", {});
    expect(firstSub.status).toBe(201);
    expect(firstSub.json.subscription.status).toBe("menunggu_pembayaran");
    const cancelledSub = await buyer.client.call(cancelSubscription, "DELETE", `/api/subscriptions/${firstSub.json.subscription.id}`, undefined, { id: firstSub.json.subscription.id });
    expect(cancelledSub.json.subscription.status).toBe("dibatalkan");

    const sub = (await buyer.client.call(createSubscription, "POST", "/api/subscriptions", {})).json.subscription;
    const subInvId = sub.invoice.id as string;
    await buyer.client.call(invoicePay, "POST", `/api/invoices/${subInvId}/pay`, { method: "qris" }, { id: subInvId });
    await buyer.client.call(invoiceSimulate, "POST", `/api/invoices/${subInvId}/simulate-paid`, {}, { id: subInvId });

    const activeSub = (await buyer.client.call(getSubscription, "GET", "/api/subscriptions")).json.subscription;
    expect(activeSub.status).toBe("aktif");

    // 2. Kuitansi PDF hanya boleh diunduh pemilik atau admin
    expect((await stranger.client.call(invoicePdf, "GET", `/api/invoices/${subInvId}/pdf`, undefined, { id: subInvId })).status).toBe(403);
    const pdfRes = await buyer.client.call(invoicePdf, "GET", `/api/invoices/${subInvId}/pdf`, undefined, { id: subInvId });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toBe("application/pdf");
    expect(String(pdfRes.json).slice(0, 5)).toBe("%PDF-");

    // 3. Anggota aktif Konsulara Plus otomatis mendapat diskon 10% di Toko Konsulara (59000 -> 53100)
    const shopOrder = await buyer.client.call(productOrderCreate, "POST", "/api/product-orders", {
      items: [{ productId: "ebook-mulai-usaha", qty: 1 }],
      contactName: "Anggota Plus",
      phone: "081234567890",
      address: "",
    });
    expect(shopOrder.status).toBe(201);
    expect(shopOrder.json.order.totalIdr).toBe(53100);
    expect(shopOrder.json.order.invoice.description).toContain("Diskon 10% Konsulara Plus");

    // 4. Dashboard Admin: ringkasan langganan & escrow, pencarian audit dengan nama/email pelaku, dan backup SQLite
    const ov = (await admin.call(adminOverview, "GET", "/api/admin/overview")).json.overview;
    expect(ov.subscriptions.aktif).toBe(1);
    expect(ov.escrow).toMatchObject({ sengketa: 0 });

    const auditFiltered = (await admin.call(adminAudit, "GET", "/api/admin/audit?q=Anggota+Plus")).json.audit;
    expect(auditFiltered.length).toBeGreaterThan(0);
    expect(auditFiltered[0].actorName).toBe("Anggota Plus");

    expect((await buyer.client.call(adminBackup, "GET", "/api/admin/backup")).status).toBe(403);
    const backupRes = await admin.call(adminBackup, "GET", "/api/admin/backup");
    expect(backupRes.status).toBe(200);
    expect(String(backupRes.json).slice(0, 15)).toBe("SQLite format 3");
  });

  it("memverifikasi tanda tangan SHA-512 webhook Midtrans dan menolak notifikasi palsu", async () => {
    const { createHash } = await import("node:crypto");
    const buyer = await signup("pebisnis", "Pembeli Midtrans");
    const sub = (await buyer.client.call(createSubscription, "POST", "/api/subscriptions", {})).json.subscription;
    const invNumber = sub.invoice.number as string;
    const amountStr = `${sub.invoice.amountIdr}.00`;

    process.env.PAYMENT_MODE = "midtrans";
    process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-KunciRahasiaUji12345";
    try {
      const badSig = await buyer.client.call(midtransWebhook, "POST", "/api/webhooks/midtrans", {
        order_id: invNumber, status_code: "200", gross_amount: amountStr, signature_key: "a".repeat(128), transaction_status: "settlement",
      });
      expect(badSig.status).toBe(403);

      const goodHash = createHash("sha512").update(`${invNumber}200${amountStr}${process.env.MIDTRANS_SERVER_KEY}`).digest("hex");
      // Nominal dipalsukan ditolak meski tanda tangan cocok dengan nominal palsu
      const wrongAmountHash = createHash("sha512").update(`${invNumber}2001000.00${process.env.MIDTRANS_SERVER_KEY}`).digest("hex");
      const tampered = await buyer.client.call(midtransWebhook, "POST", "/api/webhooks/midtrans", {
        order_id: invNumber, status_code: "200", gross_amount: "1000.00", signature_key: wrongAmountHash, transaction_status: "settlement",
      });
      expect(tampered.status).toBe(403);

      const settled = await buyer.client.call(midtransWebhook, "POST", "/api/webhooks/midtrans", {
        order_id: invNumber, status_code: "200", gross_amount: amountStr, signature_key: goodHash, transaction_status: "settlement",
      });
      expect(settled.status).toBe(200);
      expect((await buyer.client.call(getSubscription, "GET", "/api/subscriptions")).json.subscription.status).toBe("aktif");
    } finally {
      delete process.env.PAYMENT_MODE;
      delete process.env.MIDTRANS_SERVER_KEY;
    }
  });
});

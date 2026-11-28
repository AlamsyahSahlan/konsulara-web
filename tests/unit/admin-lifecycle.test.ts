import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { DELETE as closeAccount } from "@/app/api/auth/account/route";
import { GET as publicConsultants } from "@/app/api/consultants/route";
import { GET as publicProfile } from "@/app/api/consultants/[id]/route";
import { GET as availability } from "@/app/api/consultants/[id]/availability/route";
import { GET as publicReviews } from "@/app/api/consultants/[id]/reviews/route";
import { GET as publicPhoto } from "@/app/api/consultants/[id]/photo/route";
import { PUT as saveProfile } from "@/app/api/consultants/me/route";
import { PUT as savePhoto } from "@/app/api/consultants/me/photo/route";
import { PUT as saveSettings } from "@/app/api/consultants/me/settings/route";
import { POST as uploadDoc } from "@/app/api/consultants/me/documents/route";
import { POST as decideProfile, DELETE as deleteProfile } from "@/app/api/admin/consultants/[id]/route";
import { GET as demoSettings, PUT as changeDemos } from "@/app/api/admin/consultants/demo/route";
import { POST as changeUserStatus } from "@/app/api/admin/users/[id]/route";
import { GET as transactions } from "@/app/api/admin/transactions/route";
import { GET as publicServices } from "@/app/api/services/route";
import { POST as createService, GET as adminServices } from "@/app/api/admin/services/route";
import { PUT as updateService, DELETE as removeService } from "@/app/api/admin/services/[id]/route";
import { GET as ownedServices, POST as createOwnService } from "@/app/api/portal/services/route";
import { PUT as updateOwnService } from "@/app/api/portal/services/[id]/route";
import { GET as ownedOrders } from "@/app/api/portal/orders/route";
import { GET as ownedBookings } from "@/app/api/portal/bookings/route";
import { POST as createBooking } from "@/app/api/bookings/route";
import { GET as getBooking } from "@/app/api/bookings/[id]/route";
import { POST as bookingAction } from "@/app/api/bookings/[id]/action/route";
import { POST as createReview } from "@/app/api/bookings/[id]/review/route";
import { POST as payInvoice } from "@/app/api/invoices/[id]/pay/route";
import { POST as simulatePaid } from "@/app/api/invoices/[id]/simulate-paid/route";
import { GET as messages, POST as sendMessage } from "@/app/api/conversations/[id]/messages/route";
import { GET as myOrders, POST as createOrder } from "@/app/api/orders/route";
import { POST as orderAction } from "@/app/api/orders/[id]/action/route";
import { POST as createProductOrder } from "@/app/api/product-orders/route";
import { POST as productAction } from "@/app/api/product-orders/[id]/action/route";
import { POST as answerQuestion } from "@/app/api/community/questions/[id]/answers/route";
import { POST as createReport } from "@/app/api/reports/route";
import sitemap from "@/app/sitemap";
import { upcomingSlots } from "@/features/sinara/booking";
import { CONSULTANTS, type Consultant } from "@/features/sinara/consultants";
import { SEED_QUESTIONS } from "@/features/sinara/community";
import { SERVICES, type ServiceItem } from "@/features/sinara/services";
import { searchSite } from "@/features/sinara/site-search";
import type { SessionUser } from "@/server/platform/auth";
import type { BookingView } from "@/server/platform/bookings";
import { getRecord, listPublicConsultants, type ConsultantRecord } from "@/server/platform/consultants";
import { closeDb, getDb, row } from "@/server/platform/db";
import type { OrderView } from "@/server/platform/orders";
import { listServices, type ServiceInput } from "@/server/platform/services";
import { ADMIN, PASSWORD, TestClient, uniqueEmail, withFreshPlatform } from "./platform-fixture";

withFreshPlatform();

const REASON = "Tindakan telah diperiksa untuk menjaga riwayat layanan.";
const PROFILE = {
  name: "Sari Konsultan", title: "Konsultan keuangan UMKM", categories: ["keuangan"], experienceYears: 6, priceIdr: 150000, city: "Bandung",
  online: true, inPerson: false, bio: "Mendampingi usaha kecil dalam pengelolaan arus kas dan perencanaan keuangan.",
  expertise: ["Arus kas"], days: [0, 1, 2, 3, 4, 5, 6], slots: ["09:00", "10:00", "11:00"],
  credentialsNote: "Praktisi keuangan dengan pengalaman pendampingan usaha kecil.",
};
const DELETION = { purpose: "test", reason: REASON, confirmationName: PROFILE.name };
const photo = () => ({ raw: new Blob([Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 1, 2, 3, 4)]), contentType: "image/png" });
const pdfDoc = () => ({ raw: new Blob([new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\n")]), contentType: "application/pdf" });

async function signup(role: "pebisnis" | "konsultan" = "pebisnis") {
  const client = new TestClient();
  const result = await client.call<{ user: SessionUser }>(register, "POST", "/api/auth/register", {
    name: "Pengguna Uji", email: uniqueEmail(role), password: PASSWORD, role, ...(role === "konsultan" ? { phone: "081234567890" } : {}),
  });
  expect(result.status).toBe(201);
  return { client, user: result.json.user };
}

async function adminClient() {
  const client = new TestClient();
  expect((await client.call(login, "POST", "/api/auth/login", ADMIN)).status).toBe(200);
  return client;
}

async function consultant(admin: TestClient, verified = true) {
  const owner = await signup("konsultan");
  const result = await owner.client.call<{ consultant: ConsultantRecord }>(saveProfile, "PUT", "/api/consultants/me", PROFILE);
  expect(result.status).toBe(200);
  expect((await owner.client.call(savePhoto, "PUT", "/api/consultants/me/photo", undefined, {}, photo())).status).toBe(200);
  expect((await owner.client.call(saveSettings, "PUT", "/api/consultants/me/settings", {
    acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 8, intakePrompt: "",
    legalName: PROFILE.name, identityNumber: "3273010101900001", bankName: "BCA", bankAccountNumber: "1234567890", bankAccountHolder: PROFILE.name,
  })).status).toBe(200);
  expect((await owner.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=ktp&label=KTP+Uji", undefined, {}, photo())).status).toBe(201);
  expect((await owner.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Uji", undefined, {}, pdfDoc())).status).toBe(201);
  expect((await owner.client.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=sertifikat&label=Sertifikat+Uji", undefined, {}, pdfDoc())).status).toBe(201);
  const record = result.json.consultant;
  if (verified) expect((await decide(admin, record.id, "approve")).status).toBe(200);
  return { ...owner, record };
}

function decide(client: TestClient, id: string, action: string, reason: string | undefined = REASON) {
  return client.call<{ consultant: ConsultantRecord }>(decideProfile, "POST", `/api/admin/consultants/${id}`, { action, reason }, { id });
}

function slotFor(record: Consultant, skip = 0) {
  return upcomingSlots(record, [], new Date(), 14).flatMap((day) => day.slots.map((time) => ({ date: day.date, time })))[skip];
}

function book(client: TestClient, record: Consultant, skip = 0) {
  return client.call<{ booking: BookingView }>(createBooking, "POST", "/api/bookings", {
    consultantId: record.id, categoryId: record.categories[0], channel: "chat", contactName: "Budi Contoh",
    topic: "Butuh bantuan merencanakan keuangan dan arus kas usaha.", ...slotFor(record, skip),
  });
}

async function pay(client: TestClient, id: string) {
  expect((await client.call(payInvoice, "POST", `/api/invoices/${id}/pay`, { method: "qris" }, { id })).status).toBe(200);
  expect((await client.call(simulatePaid, "POST", `/api/invoices/${id}/simulate-paid`, {}, { id })).status).toBe(200);
}

function serviceInput(consultantId: string): ServiceInput {
  return { title: "Pendampingan Arus Kas Usaha", consultantId, category: "keuangan", priceIdr: 240000, leadTimeDays: 4, summary: "Pendampingan penyusunan catatan arus kas untuk usaha kecil.", deliverables: ["Laporan arus kas"], needs: ["Catatan transaksi"], published: true };
}

function order(client: TestClient, serviceId: string) {
  return client.call<{ order: OrderView }>(createOrder, "POST", "/api/orders", { serviceId, contactName: "Budi Contoh", notes: "Mohon bantu merapikan catatan arus kas usaha saya." });
}

describe("arsip konsultan dan pelestarian riwayat", () => {
  it("penangguhan tetap mengizinkan pekerjaan lama; arsip menjaga chat, ulasan, jawaban, invoice, dan status sebelumnya", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const buyer = await signup();
    const id = owner.record.id;
    const created = await book(buyer.client, owner.record);
    expect(created.status).toBe(201);
    const booking = created.json.booking;
    expect((await decide(admin, id, "archive")).status).toBe(409);
    const approved = await owner.client.call<{ booking: BookingView }>(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id });
    await pay(buyer.client, approved.json.booking.invoice!.id);
    const confirmed = await owner.client.call<{ booking: BookingView }>(getBooking, "GET", `/api/bookings/${booking.id}`, undefined, { id: booking.id });
    const conversationId = confirmed.json.booking.conversationId!;
    expect((await owner.client.call(sendMessage, "POST", `/api/conversations/${conversationId}/messages`, { text: "Catatan arus kas sudah kami tinjau." }, { id: conversationId })).status).toBe(201);
    const question = SEED_QUESTIONS.find((item) => item.category === "keuangan")!;
    expect((await owner.client.call(answerQuestion, "POST", `/api/community/questions/${question.id}/answers`, { text: "Pisahkan uang usaha dan catat pemasukan serta pengeluaran setiap hari." }, { id: question.id })).status).toBe(201);

    expect((await decide(admin, id, "suspend")).json.consultant.status).toBe("suspended");
    expect((await book(buyer.client, owner.record, 1)).status).toBe(404);
    expect((await owner.client.call(saveProfile, "PUT", "/api/consultants/me", PROFILE)).status).toBe(403);
    expect((await owner.client.call(savePhoto, "PUT", "/api/consultants/me/photo", undefined, {}, photo())).status).toBe(403);
    expect((await owner.client.call(ownedBookings, "GET", "/api/portal/bookings")).json.bookings).toHaveLength(1);
    expect((await owner.client.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "complete" }, { id: booking.id })).status).toBe(200);
    expect((await buyer.client.call(createReview, "POST", `/api/bookings/${booking.id}/review`, { rating: 4, text: "Pendampingan membantu menata keuangan usaha." }, { id: booking.id })).status).toBe(201);

    const tables = ["bookings", "invoices", "reviews", "conversations", "messages", "answers"] as const;
    const snapshot = tables.map((table) => getDb().prepare(`SELECT * FROM ${table}`).all());
    const archived = await decide(admin, id, "archive");
    expect(archived.json.consultant).toMatchObject({ status: "archived", archiveReason: REASON, reviews: 1, name: PROFILE.name });
    expect(archived.json.consultant.archivedAt).toBeTruthy();
    expect(tables.map((table) => getDb().prepare(`SELECT * FROM ${table}`).all())).toEqual(snapshot);
    expect((await new TestClient().call(publicProfile, "GET", `/api/consultants/${id}`, undefined, { id })).status).toBe(404);
    expect((await owner.client.call(publicProfile, "GET", `/api/consultants/${id}`, undefined, { id })).json.bookable).toBe(false);
    expect((await owner.client.call(publicReviews, "GET", `/api/consultants/${id}/reviews`, undefined, { id })).json.reviews).toHaveLength(1);
    expect((await buyer.client.call(messages, "GET", `/api/conversations/${conversationId}/messages`, undefined, { id: conversationId })).json.messages[0].text).toContain("sudah kami tinjau");
    expect((await owner.client.call(saveProfile, "PUT", "/api/consultants/me", PROFILE)).status).toBe(403);
    expect((await admin.call(deleteProfile, "DELETE", `/api/admin/consultants/${id}`, DELETION, { id })).status).toBe(409);
    expect((await decide(admin, id, "restore")).json.consultant.status).toBe("suspended");
    expect(listPublicConsultants().some((item) => item.id === id)).toBe(false);
    expect((await decide(admin, id, "reinstate")).json.consultant.status).toBe("verified");
    expect(listPublicConsultants().find((item) => item.id === id)?.reviews).toBe(1);
    expect((await buyer.client.call(getBooking, "GET", `/api/bookings/${booking.id}`, undefined, { id: booking.id })).json.booking.consultantName).toBe(PROFILE.name);
    expect(getDb().prepare("SELECT a.detail, u.role FROM audit_log a JOIN users u ON a.actor_user_id=u.id WHERE a.action='consultant.archive' AND a.target=?").get(id)).toMatchObject({ detail: REASON, role: "admin" });
  });

  it.each(["pending", "rejected"] as const)("pemulihan tidak memverifikasi otomatis profil %s", async (status) => {
    const admin = await adminClient();
    const owner = await consultant(admin, false);
    if (status === "rejected") expect((await decide(admin, owner.record.id, "reject")).status).toBe(200);
    expect((await decide(admin, owner.record.id, "archive")).status).toBe(200);
    expect((await decide(admin, owner.record.id, "approve")).status).toBe(409);
    expect((await decide(admin, owner.record.id, "restore")).json.consultant.status).toBe(status);
    expect(listPublicConsultants().some((item) => item.id === owner.record.id)).toBe(false);
  });

  it("hapus permanen memerlukan admin, arsip, klasifikasi uji/duplikat, alasan, dan nama persis; akun pemilik tetap ada", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const buyer = await signup();
    const id = owner.record.id;
    const remove = (client: TestClient, input: unknown = DELETION) => client.call(deleteProfile, "DELETE", `/api/admin/consultants/${id}`, input, { id });
    expect((await remove(new TestClient())).status).toBe(401);
    expect((await remove(buyer.client)).status).toBe(403);
    expect((await remove(owner.client)).status).toBe(403);
    expect((await remove(admin)).status).toBe(409);
    expect((await decide(admin, id, "archive", "")).status).toBe(422);
    expect((await decide(admin, id, "archive")).status).toBe(200);
    expect((await remove(admin, {})).status).toBe(422);
    expect((await remove(admin, { ...DELETION, reason: "pendek" })).status).toBe(422);
    expect((await remove(admin, { ...DELETION, confirmationName: "Nama salah" })).status).toBe(422);
    expect((await remove(admin, { ...DELETION, purpose: "ulasan-negatif" })).status).toBe(422);
    expect((await remove(admin, { ...DELETION, purpose: "duplicate" })).status).toBe(200);
    expect(getRecord(id)).toBeUndefined();
    expect(getDb().prepare("SELECT status FROM users WHERE id=?").get(owner.user.id)).toMatchObject({ status: "active" });
    expect(getDb().prepare("SELECT detail FROM audit_log WHERE action='consultant.delete' AND target=?").get(id)).toMatchObject({ detail: `duplicate: ${REASON}` });
    closeDb();
    expect(getRecord(id)).toBeUndefined();
    expect((await remove(admin)).status).toBe(404);
  });

  it.each(["report", "answer", "service"] as const)("profil dengan %s tetap tidak dapat dihapus walaupun tidak memiliki transaksi", async (kind) => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const id = owner.record.id;
    if (kind === "report") {
      const reporter = await signup();
      expect((await reporter.client.call(createReport, "POST", "/api/reports", { targetType: "consultant", targetId: id, reason: "Profil perlu ditinjau karena informasi tidak sesuai." })).status).toBe(201);
    } else if (kind === "answer") {
      const question = SEED_QUESTIONS.find((item) => item.category === "keuangan")!;
      expect((await owner.client.call(answerQuestion, "POST", `/api/community/questions/${question.id}/answers`, { text: "Catat arus kas secara teratur dan bedakan uang pribadi serta usaha." }, { id: question.id })).status).toBe(201);
    } else {
      expect((await admin.call(createService, "POST", "/api/admin/services", { ...serviceInput(id), published: false })).status).toBe(201);
    }
    expect((await decide(admin, id, "archive")).status).toBe(200);
    expect((await admin.call(deleteProfile, "DELETE", `/api/admin/consultants/${id}`, DELETION, { id })).status).toBe(409);
    expect(getRecord(id)?.status).toBe("archived");
  });
});

describe("profil contoh tersimpan dan konsisten di semua katalog", () => {
  it("sembunyikan per profil/global memengaruhi API, pemesanan, jasa, pencarian, sitemap; riwayat operator tetap dapat diakses", async () => {
    const admin = await adminClient();
    const buyer = await signup();
    const demo = CONSULTANTS[0];
    const existing = (await book(buyer.client, demo)).json.booking;
    const acceptedDemo = await admin.call<{ booking: BookingView }>(bookingAction, "POST", `/api/bookings/${existing.id}/action`, { action: "confirm" }, { id: existing.id });
    expect(acceptedDemo.status).toBe(200);
    await pay(buyer.client, acceptedDemo.json.booking.invoice!.id);
    expect((await buyer.client.call(changeDemos, "PUT", "/api/admin/consultants/demo", { scope: "all", enabled: false, reason: REASON })).status).toBe(403);
    expect((await admin.call(changeDemos, "PUT", "/api/admin/consultants/demo", { scope: "all", enabled: false })).status).toBe(422);
    expect((await admin.call(changeDemos, "PUT", "/api/admin/consultants/demo", { scope: "profile", id: demo.id, hidden: true, reason: REASON })).status).toBe(200);
    closeDb();
    expect((await admin.call(demoSettings, "GET", "/api/admin/consultants/demo")).json.consultants.find((item: { id: string }) => item.id === demo.id).hidden).toBe(true);
    const visible = (await new TestClient().call<{ consultants: Consultant[] }>(publicConsultants, "GET", "/api/consultants?includeDemo=1")).json.consultants;
    const services = (await new TestClient().call<{ services: ServiceItem[] }>(publicServices, "GET", "/api/services")).json.services;
    expect(visible).toHaveLength(CONSULTANTS.length - 1);
    expect(visible.some((item) => item.id === demo.id)).toBe(false);
    expect(services.some((item) => item.consultantId === demo.id)).toBe(false);
    expect((await new TestClient().call(publicProfile, "GET", `/api/consultants/${demo.id}`, undefined, { id: demo.id })).status).toBe(404);
    expect((await new TestClient().call(availability, "GET", `/api/consultants/${demo.id}/availability`, undefined, { id: demo.id })).status).toBe(404);
    expect((await book(buyer.client, demo, 1)).status).toBe(404);
    expect(searchSite(demo.name, 40, visible, services).some((item) => item.href === `/konsultan/${demo.id}`)).toBe(false);
    const urls = (await sitemap()).map((item) => item.url);
    expect(urls.some((url) => url.endsWith(`/konsultan/${demo.id}`))).toBe(false);
    for (const service of SERVICES.filter((item) => item.consultantId === demo.id)) expect(urls.some((url) => url.endsWith(`/jasa/${service.id}`))).toBe(false);
    expect((await admin.call(getBooking, "GET", `/api/bookings/${existing.id}`, undefined, { id: existing.id })).json.booking.consultantName).toBe(demo.name);
    expect((await admin.call(bookingAction, "POST", `/api/bookings/${existing.id}/action`, { action: "complete" }, { id: existing.id })).status).toBe(200);
    expect((await admin.call(changeDemos, "PUT", "/api/admin/consultants/demo", { scope: "all", enabled: false, reason: REASON })).status).toBe(200);
    closeDb();
    expect(listPublicConsultants()).toHaveLength(0);
    expect(listServices()).toHaveLength(0);
    expect((await admin.call(changeDemos, "PUT", "/api/admin/consultants/demo", { scope: "all", enabled: true, reason: REASON })).status).toBe(200);
    expect(listPublicConsultants()).toHaveLength(CONSULTANTS.length - 1);
    expect((await admin.call(changeDemos, "PUT", "/api/admin/consultants/demo", { scope: "profile", id: demo.id, hidden: false, reason: REASON })).status).toBe(200);
    expect(listPublicConsultants()).toHaveLength(CONSULTANTS.length);
  });
});

describe("jasa nyata, kepemilikan, dan tindakan admin", () => {
  it("konsultan hanya mengelola jasa/pesanan sendiri dan perubahan katalog tidak mengubah judul maupun harga pesanan lama", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const other = await consultant(admin);
    const buyer = await signup();
    const input = serviceInput(owner.record.id);
    const saved = await owner.client.call<{ service: ServiceItem }>(createOwnService, "POST", "/api/portal/services", input);
    expect(saved.status).toBe(201);
    const id = saved.json.service.id;
    expect((await other.client.call(updateOwnService, "PUT", `/api/portal/services/${id}`, { ...input, consultantId: other.record.id }, { id })).status).toBe(403);
    expect((await owner.client.call(createOwnService, "POST", "/api/portal/services", { ...input, consultantId: other.record.id })).status).toBe(403);
    expect((await buyer.client.call(adminServices, "GET", "/api/admin/services")).status).toBe(403);
    expect((await owner.client.call(removeService, "DELETE", `/api/admin/services/${id}`, { reason: REASON, confirmationName: input.title }, { id })).status).toBe(403);
    expect((await other.client.call(ownedServices, "GET", `/api/portal/services?consultantId=${owner.record.id}`)).json.services).toHaveLength(0);
    expect((await order(owner.client, id)).status).toBe(403);
    const created = await order(buyer.client, id);
    expect(created.status).toBe(201);
    const purchase = created.json.order;
    await pay(buyer.client, purchase.invoice!.id);
    expect((await other.client.call(ownedOrders, "GET", `/api/portal/orders?consultantId=${owner.record.id}`)).json.orders).toHaveLength(0);
    expect((await other.client.call(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "accept" }, { id: purchase.id })).status).toBe(403);
    expect((await admin.call(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "accept" }, { id: purchase.id })).status).toBe(403);
    expect((await owner.client.call(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "accept" }, { id: purchase.id })).status).toBe(200);
    expect((await decide(admin, owner.record.id, "archive")).status).toBe(409);
    expect((await decide(admin, owner.record.id, "suspend")).status).toBe(200);
    expect(listServices().some((item) => item.id === id)).toBe(false);
    expect((await owner.client.call(ownedOrders, "GET", "/api/portal/orders")).json.orders).toHaveLength(1);
    expect((await owner.client.call(updateOwnService, "PUT", `/api/portal/services/${id}`, { ...input, published: false }, { id })).status).toBe(403);
    expect((await owner.client.call(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "complete" }, { id: purchase.id })).status).toBe(200);
    const changed = { ...input, title: "Pendampingan Arus Kas Paket Baru", priceIdr: 500000, published: false };
    expect((await admin.call(updateService, "PUT", `/api/admin/services/${id}`, changed, { id })).status).toBe(200);
    const history = (await buyer.client.call(myOrders, "GET", "/api/orders")).json.orders[0];
    expect(history).toMatchObject({ serviceTitle: input.title, priceIdr: input.priceIdr, status: "selesai" });
    expect(history.invoice).toMatchObject({ amountIdr: input.priceIdr, description: `Jasa: ${input.title}` });
    expect((await admin.call(removeService, "DELETE", `/api/admin/services/${id}`, { reason: REASON, confirmationName: changed.title }, { id })).status).toBe(409);
    expect((await decide(admin, owner.record.id, "archive")).status).toBe(200);
    const unused = await admin.call<{ service: ServiceItem }>(createService, "POST", "/api/admin/services", { ...input, published: false });
    const unusedId = unused.json.service.id;
    expect((await admin.call(removeService, "DELETE", `/api/admin/services/${unusedId}`, { reason: REASON, confirmationName: input.title }, { id: unusedId })).status).toBe(200);
    closeDb();
    expect(listServices(true).some((item) => item.id === unusedId)).toBe(false);
  });

  it("admin membatalkan sesi dan jasa nyata dengan alasan, mengembalikan pembayaran, tanpa mendapat akses chat privat", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const buyer = await signup();
    const booking = (await book(buyer.client, owner.record)).json.booking;
    const accepted = await owner.client.call<{ booking: BookingView }>(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id });
    await pay(buyer.client, accepted.json.booking.invoice!.id);
    const confirmed = await owner.client.call<{ booking: BookingView }>(getBooking, "GET", `/api/bookings/${booking.id}`, undefined, { id: booking.id });
    const conversationId = confirmed.json.booking.conversationId!;
    expect((await admin.call(messages, "GET", `/api/conversations/${conversationId}/messages`, undefined, { id: conversationId })).status).toBe(403);
    expect((await admin.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "cancel" }, { id: booking.id })).status).toBe(422);
    const cancelled = await admin.call<{ booking: BookingView }>(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "cancel", reason: REASON }, { id: booking.id });
    expect(cancelled.json.booking.status).toBe("dibatalkan");
    expect(cancelled.json.booking.invoice?.status).toBe("dikembalikan");
    expect((await buyer.client.call(messages, "GET", `/api/conversations/${conversationId}/messages`, undefined, { id: conversationId })).status).toBe(200);
    const service = (await admin.call<{ service: ServiceItem }>(createService, "POST", "/api/admin/services", serviceInput(owner.record.id))).json.service;
    const purchase = (await order(buyer.client, service.id)).json.order;
    await pay(buyer.client, purchase.invoice!.id);
    expect((await owner.client.call(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "accept" }, { id: purchase.id })).status).toBe(200);
    expect((await admin.call(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "cancel", reason: "pendek" }, { id: purchase.id })).status).toBe(422);
    const stopped = await admin.call<{ order: OrderView }>(orderAction, "POST", `/api/orders/${purchase.id}/action`, { action: "cancel", reason: REASON }, { id: purchase.id });
    expect(stopped.json.order.invoice?.status).toBe("dikembalikan");
    expect((await buyer.client.call(transactions, "GET", "/api/admin/transactions")).status).toBe(403);
    const all = await admin.call(transactions, "GET", "/api/admin/transactions");
    expect(all.json.bookings).toHaveLength(1);
    expect(all.json.bookings[0].conversationId).toBeNull();
    expect(all.json.orders).toHaveLength(1);
    expect(getDb().prepare("SELECT body FROM notifications WHERE user_id=? AND event='booking.cancel'").get(owner.user.id)).toMatchObject({ body: expect.stringContaining(REASON) });
    expect(getDb().prepare("SELECT body FROM notifications WHERE user_id=? AND event='order.cancel'").get(buyer.user.id)).toMatchObject({ body: expect.stringContaining("Admin Konsulara") });
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM invoices WHERE status='dikembalikan'").get()).toMatchObject({ n: 2 });
  });
});

describe("penonaktifan dan penutupan akun", () => {
  it("akun nonaktif tidak tampil atau menerima pesanan; penutupan menunggu pekerjaan selesai dan arsip pemilik terhapus tidak bisa dipulihkan", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const buyer = await signup();
    const id = owner.record.id;
    expect((await owner.client.call(savePhoto, "PUT", "/api/consultants/me/photo", undefined, {}, photo())).status).toBe(200);
    const booking = (await book(buyer.client, owner.record)).json.booking;
    expect((await owner.client.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id })).status).toBe(200);
    expect((await owner.client.call(closeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(409);
    expect((await buyer.client.call(closeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(409);
    expect((await admin.call(changeUserStatus, "POST", `/api/admin/users/${owner.user.id}`, { status: "suspended" }, { id: owner.user.id })).status).toBe(422);
    expect((await admin.call(changeUserStatus, "POST", `/api/admin/users/${owner.user.id}`, { status: "suspended", reason: REASON }, { id: owner.user.id })).status).toBe(200);
    expect(listPublicConsultants().some((item) => item.id === id)).toBe(false);
    expect((await new TestClient().call(publicProfile, "GET", `/api/consultants/${id}`, undefined, { id })).status).toBe(404);
    expect((await new TestClient().call(publicPhoto, "GET", `/api/consultants/${id}/photo`, undefined, { id })).status).toBe(404);
    expect((await book(buyer.client, owner.record, 1)).status).toBe(404);
    expect((await admin.call(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "cancel", reason: REASON }, { id: booking.id })).status).toBe(200);
    expect((await admin.call(changeUserStatus, "POST", `/api/admin/users/${owner.user.id}`, { status: "active", reason: REASON }, { id: owner.user.id })).status).toBe(200);
    expect((await owner.client.call(login, "POST", "/api/auth/login", { email: owner.user.email, password: PASSWORD })).status).toBe(200);
    expect((await owner.client.call(closeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(200);
    expect(getRecord(id)).toMatchObject({ status: "archived", name: "Konsultan terhapus", photoUrl: null });
    expect((await decide(admin, id, "restore")).status).toBe(409);
    expect((await admin.call(deleteProfile, "DELETE", `/api/admin/consultants/${id}`, { ...DELETION, confirmationName: "Konsultan terhapus" }, { id })).status).toBe(409);
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM invoices WHERE ref_id=?").get(booking.id)).toMatchObject({ n: 1 });
  });

  it.each(["service", "product"] as const)("penutupan pembeli diblokir pesanan %s aktif dan tetap menyimpan riwayat sesudah dibatalkan", async (kind) => {
    const admin = await adminClient();
    const buyer = await signup();
    const created = kind === "service"
      ? await order(buyer.client, SERVICES[0].id)
      : await buyer.client.call(createProductOrder, "POST", "/api/product-orders", { items: [{ productId: "harga-jual-titik-impas", qty: 1 }], contactName: "Budi Contoh", phone: "081234567890", address: "Jalan Contoh Nomor 15, Bandung 40111" });
    expect(created.status).toBe(201);
    expect((await buyer.client.call(closeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(409);
    const id = created.json.order.id as string;
    const action = kind === "service" ? orderAction : productAction;
    const path = kind === "service" ? `/api/orders/${id}/action` : `/api/product-orders/${id}/action`;
    expect((await admin.call(action, "POST", path, { action: "cancel", reason: REASON }, { id })).status).toBe(200);
    expect((await buyer.client.call(closeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(200);
    expect(getDb().prepare("SELECT status FROM users WHERE id=?").get(buyer.user.id)).toMatchObject({ status: "deleted" });
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM invoices WHERE ref_id=?").get(id)).toMatchObject({ n: 1 });
    if (kind === "product") expect(getDb().prepare("SELECT contact_name, phone, address FROM product_orders WHERE id=?").get(id)).toMatchObject({ contact_name: "Pengguna terhapus", phone: "", address: "" });
  });

  it("tagihan kedaluwarsa dilepas sebelum arsip sehingga tidak mengunci profil selamanya", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const buyer = await signup();
    const booking = (await book(buyer.client, owner.record)).json.booking;
    const approved = await owner.client.call<{ booking: BookingView }>(bookingAction, "POST", `/api/bookings/${booking.id}/action`, { action: "confirm" }, { id: booking.id });
    getDb().prepare("UPDATE invoices SET expires_at='2000-01-01T00:00:00.000Z' WHERE id=?").run(approved.json.booking.invoice!.id);
    expect((await decide(admin, owner.record.id, "archive")).status).toBe(200);
    expect(getDb().prepare("SELECT status FROM bookings WHERE id=?").get(booking.id)).toMatchObject({ status: "kedaluwarsa" });
    expect((await admin.call(deleteProfile, "DELETE", `/api/admin/consultants/${owner.record.id}`, DELETION, { id: owner.record.id })).status).toBe(409);
  });

  it("penutupan akun melepaskan pesanan belum dibayar yang sudah kedaluwarsa", async () => {
    const buyer = await signup();
    const purchase = (await order(buyer.client, SERVICES[0].id)).json.order;
    getDb().prepare("UPDATE invoices SET expires_at='2000-01-01T00:00:00.000Z' WHERE id=?").run(purchase.invoice!.id);
    expect((await buyer.client.call(closeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(200);
    expect(getDb().prepare("SELECT status FROM orders WHERE id=?").get(purchase.id)).toMatchObject({ status: "kedaluwarsa" });
  });
});

describe("migrasi aman", () => {
  it("upgrade versi 4 menjaga akun, konsultan, pesanan, invoice dan mengisi judul jasa historis", async () => {
    const admin = await adminClient();
    const owner = await consultant(admin);
    const buyer = await signup();
    const purchase = (await order(buyer.client, SERVICES[0].id)).json.order;
    const invoice = getDb().prepare("SELECT * FROM invoices WHERE id=?").get(purchase.invoice!.id);
    getDb().exec(`
      DROP INDEX IF EXISTS idx_shop_products_consultant;
      ALTER TABLE shop_products DROP COLUMN consultant_id;
      ALTER TABLE shop_products DROP COLUMN approval_status;
      ALTER TABLE shop_products DROP COLUMN rejection_reason;
      DROP TABLE product_digital_files;
      ALTER TABLE consultants DROP COLUMN archived_at;
      ALTER TABLE consultants DROP COLUMN archive_reason;
      ALTER TABLE consultants DROP COLUMN photo_storage_key;
      ALTER TABLE orders DROP COLUMN service_title;
      DROP TABLE demo_consultant_visibility;
      DROP TABLE consulting_services;
      DROP TABLE consultant_settings;
      DROP TABLE consultant_documents;
      DROP TABLE escrow_holds;
      DROP TABLE consultant_payouts;
      DROP TABLE booking_details;
      DROP TABLE order_deliverables;
      DROP TABLE subscriptions;
      DROP TABLE password_resets;
      DELETE FROM app_meta WHERE key='services_seeded';
      PRAGMA user_version=4;
    `);
    closeDb();
    expect(getDb().prepare("PRAGMA user_version").get()).toMatchObject({ user_version: 10 });
    expect(getRecord(owner.record.id)).toMatchObject({ status: "verified", archivedAt: null, archiveReason: null, name: PROFILE.name });
    expect(getDb().prepare("SELECT * FROM invoices WHERE id=?").get(purchase.invoice!.id)).toEqual(invoice);
    expect(row<{ service_title: string }>(getDb().prepare("SELECT service_title FROM orders WHERE id=?").get(purchase.id))?.service_title).toBe(purchase.serviceTitle);
    expect(listServices()).toHaveLength(SERVICES.length);
    expect((await admin.call(transactions, "GET", "/api/admin/transactions")).json.orders[0].serviceTitle).toBe(purchase.serviceTitle);
    expect((await buyer.client.call(myOrders, "GET", "/api/orders")).json.orders).toHaveLength(1);
  });
});

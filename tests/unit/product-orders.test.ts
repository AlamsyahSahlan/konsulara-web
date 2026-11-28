import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as invoicePay } from "@/app/api/invoices/[id]/pay/route";
import { GET as invoiceGet } from "@/app/api/invoices/[id]/route";
import { POST as invoiceSimulate } from "@/app/api/invoices/[id]/simulate-paid/route";
import { GET as productOrdersList, POST as productOrderCreate } from "@/app/api/product-orders/route";
import { POST as productOrderAction } from "@/app/api/product-orders/[id]/action/route";
import { GET as productDownload } from "@/app/api/product-orders/[id]/download/[file]/route";
import { GET as portalProductOrders } from "@/app/api/portal/product-orders/route";
import { getDb } from "@/server/platform/db";
import { ADMIN, PASSWORD, TestClient, uniqueEmail, withFreshPlatform } from "./platform-fixture";

withFreshPlatform();

async function signup(name = "Budi Contoh") {
  const client = new TestClient();
  const result = await client.call(register, "POST", "/api/auth/register", { name, email: uniqueEmail("pembeli"), password: PASSWORD, role: "pebisnis" });
  expect(result.status).toBe(201);
  return client;
}

async function adminClient() {
  const client = new TestClient();
  expect((await client.call(login, "POST", "/api/auth/login", ADMIN)).status).toBe(200);
  return client;
}

const DIGITAL = { items: [{ productId: "ebook-mulai-usaha", qty: 1 }], contactName: "Budi Contoh", phone: "081234567890", address: "" };
const PHYSICAL = { items: [{ productId: "rencana-bisnis-satu-halaman", qty: 2 }, { productId: "ebook-mulai-usaha", qty: 1 }], contactName: "Budi Contoh", phone: "0812-3456-7890", address: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111" };

async function placeAndPay(client: TestClient, body: unknown) {
  const created = await client.call(productOrderCreate, "POST", "/api/product-orders", body);
  expect(created.status).toBe(201);
  const invoiceId = created.json.order.invoice.id as string;
  await client.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
  await client.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
  return { id: created.json.order.id as string, invoiceId };
}

describe("pesanan produk digital", () => {
  it("langsung selesai setelah dibayar dan berkasnya hanya bisa diunduh pemilik", async () => {
    const buyer = await signup();
    const created = await buyer.call(productOrderCreate, "POST", "/api/product-orders", DIGITAL);
    expect(created.status).toBe(201);
    const { id } = created.json.order as { id: string };
    expect(created.json.order.status).toBe("menunggu_pembayaran");
    expect(created.json.order.totalIdr).toBe(59000);
    expect(created.json.order.downloads).toEqual([]);
    const file = "panduan-mulai-usaha";
    expect((await buyer.call(productDownload, "GET", `/api/product-orders/${id}/download/${file}`, undefined, { id, file })).status).toBe(404);

    const invoiceId = created.json.order.invoice.id as string;
    await buyer.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    const mine = (await buyer.call(productOrdersList, "GET", "/api/product-orders")).json.orders[0];
    expect(mine.status).toBe("selesai");
    expect(mine.downloads.map((item: { slug: string }) => item.slug)).toEqual([file]);

    const response = await productDownload(
      new Request(`http://localhost:3000/api/product-orders/${id}/download/${file}`, { headers: { Host: "localhost:3000", Cookie: buyer.cookie ?? "" } }),
      { params: Promise.resolve({ id, file }) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/pdf");
    expect(response.headers.get("content-disposition")).toContain(`${file}.pdf`);
    expect(new TextDecoder().decode((await response.arrayBuffer()).slice(0, 5))).toBe("%PDF-");

    const stranger = await signup("Orang Lain");
    expect((await stranger.call(productDownload, "GET", `/api/product-orders/${id}/download/${file}`, undefined, { id, file })).status).toBe(403);
    expect((await new TestClient().call(productDownload, "GET", `/api/product-orders/${id}/download/${file}`, undefined, { id, file })).status).toBe(401);
    const other = "kalkulator-hpp";
    expect((await buyer.call(productDownload, "GET", `/api/product-orders/${id}/download/${other}`, undefined, { id, file: other })).status).toBe(404);
  });

  it("setiap berkas digital terdaftar berhasil dibuat dengan isi yang sah (CSV dan PDF)", async () => {
    const { buildDigitalFile } = await import("@/server/platform/digital-files");
    const { DIGITAL_FILES } = await import("@/features/sinara/products");
    expect(DIGITAL_FILES.length).toBe(5);
    for (const { slug, format } of DIGITAL_FILES) {
      const built = await buildDigitalFile(slug);
      expect(built?.filename).toBe(`${slug}.${format}`);
      expect(built!.body.length).toBeGreaterThan(300);
      if (format === "pdf") expect(new TextDecoder().decode(built!.body.slice(0, 5))).toBe("%PDF-");
      else expect(new TextDecoder().decode(built!.body)).toContain("\r\n");
    }
    expect(await buildDigitalFile("tidak-ada")).toBeNull();
  });
});
describe("pesanan barang fisik", () => {
  it("harga dan ongkir dihitung server, lalu dikemas, dikirim, dan diterima", async () => {
    const admin = await adminClient();
    const buyer = await signup();
    const created = await buyer.call(productOrderCreate, "POST", "/api/product-orders", PHYSICAL);
    expect(created.json.order.subtotalIdr).toBe(69000 * 2 + 59000);
    expect(created.json.order.shippingIdr).toBe(15000);
    expect(created.json.order.totalIdr).toBe(69000 * 2 + 59000 + 15000);
    const invoiceId = created.json.order.invoice.id as string;
    expect(created.json.order.invoice.amountIdr).toBe(created.json.order.totalIdr);

    expect((await admin.call(portalProductOrders, "GET", "/api/portal/product-orders")).json.orders).toHaveLength(0);
    await buyer.call(invoicePay, "POST", `/api/invoices/${invoiceId}/pay`, { method: "qris" }, { id: invoiceId });
    await buyer.call(invoiceSimulate, "POST", `/api/invoices/${invoiceId}/simulate-paid`, {}, { id: invoiceId });
    const id = created.json.order.id as string;
    expect((await buyer.call(productOrdersList, "GET", "/api/product-orders")).json.orders[0].status).toBe("diproses");

    const queue = (await admin.call(portalProductOrders, "GET", "/api/portal/product-orders")).json.orders;
    expect(queue).toHaveLength(1);
    expect((await buyer.call(portalProductOrders, "GET", "/api/portal/product-orders")).status).toBe(403);
    expect((await buyer.call(productOrderAction, "POST", `/api/product-orders/${id}/action`, { action: "ship" }, { id })).status).toBe(403);
    expect((await admin.call(productOrderAction, "POST", `/api/product-orders/${id}/action`, { action: "complete" }, { id })).status).toBe(409);

    const shipped = await admin.call(productOrderAction, "POST", `/api/product-orders/${id}/action`, { action: "ship", tracking: "JNE1234567" }, { id });
    expect(shipped.json.order.status).toBe("dikirim");
    expect(shipped.json.order.tracking).toBe("JNE1234567");
    expect((await buyer.call(productOrderAction, "POST", `/api/product-orders/${id}/action`, { action: "cancel" }, { id })).status).toBe(409);
    expect((await buyer.call(productOrderAction, "POST", `/api/product-orders/${id}/action`, { action: "complete" }, { id })).json.order.status).toBe("selesai");
    const outbox = getDb().prepare("SELECT COUNT(*) n FROM notifications WHERE event='product-order.ship'").get() as { n: number };
    expect(outbox.n).toBeGreaterThan(0);
  });

  it("gratis ongkir bila barang fisik mencapai Rp150.000", async () => {
    const buyer = await signup();
    const created = await buyer.call(productOrderCreate, "POST", "/api/product-orders", { ...PHYSICAL, items: [{ productId: "harga-jual-titik-impas", qty: 2 }] });
    expect(created.json.order.shippingIdr).toBe(0);
    expect(created.json.order.totalIdr).toBe(150000);
  });

  it("dibatalkan sebelum dibayar membatalkan tagihan, setelah dibayar mengembalikan dana", async () => {
    const buyer = await signup();
    const unpaid = await buyer.call(productOrderCreate, "POST", "/api/product-orders", PHYSICAL);
    const unpaidId = unpaid.json.order.id as string;
    const unpaidInvoice = unpaid.json.order.invoice.id as string;
    expect((await buyer.call(productOrderAction, "POST", `/api/product-orders/${unpaidId}/action`, { action: "cancel" }, { id: unpaidId })).json.order.status).toBe("dibatalkan");
    expect((await buyer.call(invoiceGet, "GET", `/api/invoices/${unpaidInvoice}`, undefined, { id: unpaidInvoice })).json.invoice.status).toBe("dibatalkan");

    const paid = await placeAndPay(buyer, PHYSICAL);
    await buyer.call(productOrderAction, "POST", `/api/product-orders/${paid.id}/action`, { action: "cancel" }, { id: paid.id });
    expect((await buyer.call(invoiceGet, "GET", `/api/invoices/${paid.invoiceId}`, undefined, { id: paid.invoiceId })).json.invoice.status).toBe("dikembalikan");
  });

  it("pesanan yang tidak dibayar sampai batas waktu menjadi kedaluwarsa", async () => {
    const buyer = await signup();
    const created = await buyer.call(productOrderCreate, "POST", "/api/product-orders", DIGITAL);
    getDb().prepare("UPDATE invoices SET expires_at='2000-01-01T00:00:00.000Z'").run();
    const listed = (await buyer.call(productOrdersList, "GET", "/api/product-orders")).json.orders[0];
    expect(listed.id).toBe(created.json.order.id);
    expect(listed.status).toBe("kedaluwarsa");
  });
});

describe("validasi pesanan produk", () => {
  it("menolak alamat kosong untuk barang fisik, jumlah tidak sah, produk tidak dikenal, dan harga dari klien", async () => {
    const buyer = await signup();
    const post = (body: unknown) => buyer.call(productOrderCreate, "POST", "/api/product-orders", body);
    expect((await post({ ...PHYSICAL, address: "" })).status).toBe(422);
    expect((await post({ ...DIGITAL, phone: "abc" })).status).toBe(422);
    expect((await post({ ...DIGITAL, items: [{ productId: "template-laporan-keuangan", qty: 0 }] })).status).toBe(422);
    expect((await post({ ...DIGITAL, items: [{ productId: "template-laporan-keuangan", qty: 11 }] })).status).toBe(422);
    expect((await post({ ...DIGITAL, items: [{ productId: "tidak-ada", qty: 1 }] })).status).toBe(422);
    expect((await post({ ...DIGITAL, items: [{ productId: "template-laporan-keuangan", qty: 1 }, { productId: "template-laporan-keuangan", qty: 1 }] })).status).toBe(422);
    expect((await post({ ...DIGITAL, items: [{ productId: "template-laporan-keuangan", qty: 1, priceIdr: 1 }] })).status).toBe(422);
    expect((await post({ ...DIGITAL, items: [] })).status).toBe(422);
    expect((await post(DIGITAL)).status).toBe(201);
  });

  it("admin dan tamu tidak dapat berbelanja", async () => {
    const admin = await adminClient();
    expect((await admin.call(productOrderCreate, "POST", "/api/product-orders", DIGITAL)).status).toBe(403);
    expect((await new TestClient().call(productOrderCreate, "POST", "/api/product-orders", DIGITAL)).status).toBe(401);
  });

  it("basis data tetap memuat tabel invoice yang menerima jenis product setelah migrasi", () => {
    const sql = (getDb().prepare("SELECT sql FROM sqlite_master WHERE name='invoices'").get() as { sql: string }).sql;
    expect(sql).toContain("'product'");
    expect(Number((getDb().prepare("PRAGMA user_version").get() as { user_version: number }).user_version)).toBe(10);
  });
});

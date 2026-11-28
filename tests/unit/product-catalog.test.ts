import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as productsList } from "@/app/api/products/route";
import { GET as productPhoto } from "@/app/api/products/[id]/photo/route";
import { GET as adminProducts, POST as adminProductCreate } from "@/app/api/admin/products/route";
import { DELETE as adminProductDelete, PUT as adminProductUpdate } from "@/app/api/admin/products/[id]/route";
import { DELETE as adminPhotoDelete, PUT as adminPhotoPut } from "@/app/api/admin/products/[id]/photo/route";
import { POST as adminDigitalUpload, DELETE as adminDigitalDelete } from "@/app/api/admin/products/[id]/files/route";
import { POST as adminProductApproval } from "@/app/api/admin/products/[id]/approval/route";
import { GET as portalProducts, POST as portalProductCreate } from "@/app/api/portal/products/route";
import { PUT as portalProductUpdate } from "@/app/api/portal/products/[id]/route";
import { POST as portalDigitalUpload } from "@/app/api/portal/products/[id]/files/route";
import { PUT as saveConsultant } from "@/app/api/consultants/me/route";
import { PUT as saveConsultantPhoto } from "@/app/api/consultants/me/photo/route";
import { PUT as saveSettings } from "@/app/api/consultants/me/settings/route";
import { POST as uploadDoc } from "@/app/api/consultants/me/documents/route";
import { POST as adminDecideConsultant } from "@/app/api/admin/consultants/[id]/route";
import { GET as getWallet } from "@/app/api/portal/wallet/route";
import { POST as invoicePay } from "@/app/api/invoices/[id]/pay/route";
import { POST as invoiceSimulate } from "@/app/api/invoices/[id]/simulate-paid/route";
import { POST as productOrderCreate } from "@/app/api/product-orders/route";
import { POST as productOrderAction } from "@/app/api/product-orders/[id]/action/route";
import { GET as productDownload } from "@/app/api/product-orders/[id]/download/[file]/route";
import { getDb } from "@/server/platform/db";
import { getProduct } from "@/server/platform/shop-products";
import { ADMIN, PASSWORD, TestClient, uniqueEmail, withFreshPlatform } from "./platform-fixture";

withFreshPlatform();

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 1, 2, 3, 4]);
const NEW_PRODUCT = {
  title: "Buku Contoh Strategi Usaha: Subjudul Panjang", category: "memulai", kind: "fisik", priceIdr: 18000, summary: "Buku contoh yang ditambahkan admin untuk menguji alur toko.",
  highlights: ["Bab pendek", "Banyak contoh"], specs: [{ label: "Penulis", value: "Penulis Uji" }], badge: "", shopeeUrl: "", published: true,
};

async function adminClient() {
  const client = new TestClient();
  expect((await client.call(login, "POST", "/api/auth/login", ADMIN)).status).toBe(200);
  return client;
}

async function buyerClient() {
  const client = new TestClient();
  expect((await client.call(register, "POST", "/api/auth/register", { name: "Budi Contoh", email: uniqueEmail("pembeli"), password: PASSWORD, role: "pebisnis" })).status).toBe(201);
  return client;
}

const putPhoto = (client: TestClient, id: string, bytes: Uint8Array, type = "image/png") =>
  client.call(adminPhotoPut, "PUT", `/api/admin/products/${id}/photo`, undefined, { id }, { raw: bytes as unknown as BodyInit, contentType: type });

describe("katalog toko dikelola admin", () => {
  it("produk bawaan disalin sekali dan publik hanya melihat yang tampil", async () => {
    const admin = await adminClient();
    const publicList = (await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string; photoUrl: string | null; shopeeUrl: string | null }[];
    expect(publicList).toHaveLength(13);
    expect(publicList.every((item) => item.photoUrl === null && item.shopeeUrl === null)).toBe(true);
    const digital = publicList.find((item) => item.id === "ebook-mulai-usaha") as unknown as { files: { slug: string }[] };
    expect(digital.files.map((file) => file.slug)).toEqual(["panduan-mulai-usaha"]);
    expect((await admin.call(adminProducts, "GET", "/api/admin/products")).json.products).toHaveLength(13);
  });

  it("hanya admin yang boleh mengelola produk", async () => {
    const buyer = await buyerClient();
    expect((await buyer.call(adminProducts, "GET", "/api/admin/products")).status).toBe(403);
    expect((await buyer.call(adminProductCreate, "POST", "/api/admin/products", NEW_PRODUCT)).status).toBe(403);
    expect((await new TestClient().call(adminProductCreate, "POST", "/api/admin/products", NEW_PRODUCT)).status).toBe(401);
    expect((await buyer.call(adminProductDelete, "DELETE", "/api/admin/products/harga-jual-titik-impas", undefined, { id: "harga-jual-titik-impas" })).status).toBe(403);
  });

  it("admin menambah produk fisik baru dengan harga, lalu pembeli memesannya dengan harga dari server", async () => {
    const admin = await adminClient();
    const created = await admin.call(adminProductCreate, "POST", "/api/admin/products", { ...NEW_PRODUCT, shopeeUrl: "https://shopee.co.id/toko-saya/buku-1" });
    expect(created.status).toBe(201);
    const id = created.json.product.id as string;
    expect(id).toBe("buku-contoh-strategi-usaha-subjudul-panjang");
    expect(created.json.product).toMatchObject({ kind: "fisik", priceIdr: 18000, shopeeUrl: "https://shopee.co.id/toko-saya/buku-1", published: true, files: [] });
    expect(((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string }[]).map((item) => item.id)).toContain(id);

    const buyer = await buyerClient();
    const order = await buyer.call(productOrderCreate, "POST", "/api/product-orders", {
      items: [{ productId: id, qty: 2 }], contactName: "Budi Contoh", phone: "081234567890", address: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111",
    });
    expect(order.status).toBe(201);
    expect(order.json.order.subtotalIdr).toBe(36000);

    await admin.call(adminProductUpdate, "PUT", `/api/admin/products/${id}`, { ...NEW_PRODUCT, priceIdr: 20000 }, { id });
    const next = await buyer.call(productOrderCreate, "POST", "/api/product-orders", {
      items: [{ productId: id, qty: 1 }], contactName: "Budi Contoh", phone: "081234567890", address: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111",
    });
    expect(next.json.order.subtotalIdr).toBe(20000);
    expect(order.json.order.items[0].unitPriceIdr).toBe(18000);
  });

  it("judul kembar mendapat ID berbeda, dan produk digital baru ditolak karena tidak punya berkas", async () => {
    const admin = await adminClient();
    const first = await admin.call(adminProductCreate, "POST", "/api/admin/products", NEW_PRODUCT);
    const second = await admin.call(adminProductCreate, "POST", "/api/admin/products", NEW_PRODUCT);
    expect(second.json.product.id).toBe(`${first.json.product.id}-2`);
    expect((await admin.call(adminProductCreate, "POST", "/api/admin/products", { ...NEW_PRODUCT, kind: "digital" })).status).toBe(422);
  });

  it("validasi: harga, tautan Shopee yang bukan Shopee, dan isian kosong ditolak", async () => {
    const admin = await adminClient();
    const post = (body: unknown) => admin.call(adminProductCreate, "POST", "/api/admin/products", body);
    expect((await post({ ...NEW_PRODUCT, priceIdr: 0 })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, priceIdr: 12.5 })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, shopeeUrl: "https://jahat.com/shopee.co.id" })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, shopeeUrl: "http://shopee.co.id/x" })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, title: "ab" })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, highlights: [] })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, category: "lain" })).status).toBe(422);
    expect((await post({ ...NEW_PRODUCT, id: "ambil-alih" })).status).toBe(422);
    expect((await post(NEW_PRODUCT)).status).toBe(201);
  });

  it("produk digital bawaan bisa diubah harga dan teksnya tanpa kehilangan berkas unduhan", async () => {
    const admin = await adminClient();
    const current = ((await admin.call(adminProducts, "GET", "/api/admin/products")).json.products as { id: string; title: string; category: string; summary: string; highlights: string[]; specs: { label: string; value: string }[] }[]).find((item) => item.id === "ebook-mulai-usaha")!;
    const { title, category, summary, highlights, specs } = current;
    const updated = await admin.call(adminProductUpdate, "PUT", "/api/admin/products/ebook-mulai-usaha", { title, category, summary, highlights, specs, kind: "fisik", priceIdr: 42000, badge: "", shopeeUrl: "", published: true }, { id: "ebook-mulai-usaha" });
    expect(updated.json.product).toMatchObject({ priceIdr: 42000, kind: "digital" });
    expect(updated.json.product.files).toHaveLength(1);
  });

  it("produk disembunyikan tidak tampil dan tidak bisa dipesan, tetapi tetap terlihat admin", async () => {
    const admin = await adminClient();
    const created = await admin.call(adminProductCreate, "POST", "/api/admin/products", { ...NEW_PRODUCT, published: false });
    const id = created.json.product.id as string;
    expect(((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string }[]).some((item) => item.id === id)).toBe(false);
    expect(((await admin.call(adminProducts, "GET", "/api/admin/products")).json.products as { id: string }[]).some((item) => item.id === id)).toBe(true);
    const buyer = await buyerClient();
    const order = await buyer.call(productOrderCreate, "POST", "/api/product-orders", { items: [{ productId: id, qty: 1 }], contactName: "Budi Contoh", phone: "081234567890", address: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111" });
    expect(order.status).toBe(422);
  });

  it("penghapusan: produk belum pernah dipesan bisa dihapus, yang sudah dipesan tidak, dan tidak muncul lagi setelah dihapus", async () => {
    const admin = await adminClient();
    const created = await admin.call(adminProductCreate, "POST", "/api/admin/products", NEW_PRODUCT);
    const id = created.json.product.id as string;
    const deletion = { confirmationName: NEW_PRODUCT.title, reason: "Produk uji belum pernah dipesan." };
    expect((await admin.call(adminProductDelete, "DELETE", `/api/admin/products/${id}`, {}, { id })).status).toBe(422);
    expect((await admin.call(adminProductDelete, "DELETE", `/api/admin/products/${id}`, deletion, { id })).status).toBe(409);
    await admin.call(adminProductUpdate, "PUT", `/api/admin/products/${id}`, { ...NEW_PRODUCT, published: false }, { id });
    expect((await admin.call(adminProductDelete, "DELETE", `/api/admin/products/${id}`, deletion, { id })).status).toBe(200);
    expect((await admin.call(adminProductDelete, "DELETE", `/api/admin/products/${id}`, deletion, { id })).status).toBe(404);

    const buyer = await buyerClient();
    const purchase = await buyer.call(productOrderCreate, "POST", "/api/product-orders", { items: [{ productId: "harga-jual-titik-impas", qty: 1 }], contactName: "Budi Contoh", phone: "081234567890", address: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111" });
    const orderId = purchase.json.order.id as string;
    expect((await buyer.call(productOrderAction, "POST", `/api/product-orders/${orderId}/action`, { action: "cancel" }, { id: orderId })).status).toBe(200);
    const purchasedTitle = getProduct("harga-jual-titik-impas")!.title;
    getDb().prepare("UPDATE shop_products SET published=0 WHERE id='harga-jual-titik-impas'").run();
    const refused = await admin.call(adminProductDelete, "DELETE", "/api/admin/products/harga-jual-titik-impas", { ...deletion, confirmationName: purchasedTitle }, { id: "harga-jual-titik-impas" });
    expect(refused.status).toBe(409);
    expect(refused.json.error.message).toMatch(/pernah dipesan/);
    getDb().prepare("UPDATE shop_products SET published=1 WHERE id='harga-jual-titik-impas'").run();

    const title = getProduct("sop-dan-tim")!.title;
    getDb().prepare("UPDATE shop_products SET published=0 WHERE id='sop-dan-tim'").run();
    expect((await admin.call(adminProductDelete, "DELETE", "/api/admin/products/sop-dan-tim", { ...deletion, confirmationName: title }, { id: "sop-dan-tim" })).status).toBe(200);
    const ids = ((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string }[]).map((item) => item.id);
    expect(ids).not.toContain("sop-dan-tim");
    expect(ids).toHaveLength(12);
  });
});

describe("foto produk", () => {
  it("admin mengunggah foto, publik bisa melihatnya, dan foto menggantikan sampul otomatis sampai dihapus", async () => {
    const admin = await adminClient();
    expect((await putPhoto(admin, "harga-jual-titik-impas", PNG)).status).toBe(200);
    const listed = ((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string; photoUrl: string | null }[]).find((item) => item.id === "harga-jual-titik-impas")!;
    expect(listed.photoUrl).toMatch(/^\/api\/products\/harga-jual-titik-impas\/photo\?v=\d+$/);

    const response = await productPhoto(new Request("http://localhost:3000/x", { headers: { Host: "localhost:3000" } }), { params: Promise.resolve({ id: "harga-jual-titik-impas" }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);

    expect((await admin.call(adminPhotoDelete, "DELETE", "/api/admin/products/harga-jual-titik-impas/photo", undefined, { id: "harga-jual-titik-impas" })).status).toBe(200);
    expect((await new TestClient().call(productPhoto, "GET", "/api/products/harga-jual-titik-impas/photo", undefined, { id: "harga-jual-titik-impas" })).status).toBe(404);
  });

  it("menolak berkas yang bukan gambar, tipe yang salah, terlalu besar, produk tak dikenal, dan non-admin", async () => {
    const admin = await adminClient();
    expect((await putPhoto(admin, "harga-jual-titik-impas", new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]))).status).toBe(422);
    expect((await putPhoto(admin, "harga-jual-titik-impas", PNG, "text/html")).status).toBe(415);
    expect((await putPhoto(admin, "harga-jual-titik-impas", new Uint8Array(900 * 1024).fill(1))).status).toBe(413);
    expect((await putPhoto(admin, "tidak-ada", PNG)).status).toBe(404);
    expect((await putPhoto(await buyerClient(), "harga-jual-titik-impas", PNG)).status).toBe(403);
  });

  it("foto produk yang disembunyikan tidak bisa dilihat publik", async () => {
    const admin = await adminClient();
    const created = await admin.call(adminProductCreate, "POST", "/api/admin/products", { ...NEW_PRODUCT, published: false });
    const id = created.json.product.id as string;
    await putPhoto(admin, id, PNG);
    expect((await new TestClient().call(productPhoto, "GET", `/api/products/${id}/photo`, undefined, { id })).status).toBe(404);
  });
});

describe("peralihan daftar bawaan", () => {
  it("produk lama non-buku dihapus bila belum pernah dipesan dan hanya disembunyikan bila pernah, sedangkan buku admin tidak tersentuh", async () => {
    const admin = await adminClient();
    const mine = await admin.call(adminProductCreate, "POST", "/api/admin/products", NEW_PRODUCT);
    const db = getDb();
    const now = new Date().toISOString();
    const insert = db.prepare("INSERT INTO shop_products (id,title,category,kind,price_idr,summary,highlights,specs,files,published,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,1,99,?,?)");
    insert.run("kotak-kraft", "Kotak Kemasan Kraft", "memulai", "fisik", 75000, "Barang lama sebelum toko jadi toko buku.", "[]", "[]", "[]", now, now);
    insert.run("stiker-logo-usaha", "Stiker Logo", "memulai", "fisik", 39000, "Barang lama sebelum toko jadi toko buku.", "[]", "[]", "[]", now, now);
    const buyer = await buyerClient();
    const userId = (db.prepare("SELECT id FROM users WHERE role='pebisnis' LIMIT 1").get() as { id: string }).id;
    db.prepare("INSERT INTO product_orders (id,user_id,contact_name,phone,address,has_physical,subtotal_idr,shipping_idr,total_idr,status,created_at,updated_at) VALUES ('po-lama',?,'Budi','0812345678','Jl. X',1,75000,15000,90000,'selesai',?,?)").run(userId, now, now);
    db.prepare("INSERT INTO product_order_items (order_id,product_id,title,kind,qty,unit_price_idr) VALUES ('po-lama','kotak-kraft','Kotak Kemasan Kraft','fisik',1,75000)").run();
    db.prepare("UPDATE app_meta SET value='1' WHERE key='shop_seed_version'").run();
    expect(buyer).toBeTruthy();

    const all = (await admin.call(adminProducts, "GET", "/api/admin/products")).json.products as { id: string; published: boolean }[];
    expect(all.find((item) => item.id === "stiker-logo-usaha")).toBeUndefined();
    expect(all.find((item) => item.id === "kotak-kraft")?.published).toBe(false);
    expect(all.find((item) => item.id === mine.json.product.id)?.published).toBe(true);
    const publicIds = ((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string }[]).map((item) => item.id);
    expect(publicIds).not.toContain("kotak-kraft");
    expect(publicIds).toContain(mine.json.product.id);
    expect(db.prepare("SELECT value FROM app_meta WHERE key='shop_seed_version'").get()).toMatchObject({ value: "2" });
  });
});

describe("buku digital unggahan dan toko konsultan terverifikasi", () => {
  const PDF_SAMPLE = new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\n");

  it("admin membuat buku digital baru sebagai draf, mengunggah PDF, mempublikasikan, dan pembeli dapat mengunduhnya", async () => {
    const admin = await adminClient();
    const draft = await admin.call(adminProductCreate, "POST", "/api/admin/products", {
      ...NEW_PRODUCT,
      title: "E-book Arus Kas Harian UMKM",
      kind: "digital",
      published: false,
    });
    expect(draft.status).toBe(201);
    const id = draft.json.product.id as string;
    // Gagal dipublikasikan sebelum punya berkas
    expect((await admin.call(adminProductUpdate, "PUT", `/api/admin/products/${id}`, { ...NEW_PRODUCT, title: "E-book Arus Kas Harian UMKM", published: true }, { id })).status).toBe(422);

    const uploaded = await admin.call(
      adminDigitalUpload,
      "POST",
      `/api/admin/products/${id}/files?label=Panduan+Arus+Kas`,
      undefined,
      { id },
      { raw: PDF_SAMPLE as unknown as BodyInit, contentType: "application/pdf" },
    );
    expect(uploaded.status).toBe(201);
    expect(uploaded.json.product.files).toHaveLength(1);
    const slug = uploaded.json.product.files[0].slug as string;

    const published = await admin.call(adminProductUpdate, "PUT", `/api/admin/products/${id}`, { ...NEW_PRODUCT, title: "E-book Arus Kas Harian UMKM", published: true }, { id });
    expect(published.status).toBe(200);
    // Berkas satu-satunya tidak boleh dihapus saat produk tampil
    expect((await admin.call(adminDigitalDelete, "DELETE", `/api/admin/products/${id}/files?slug=${slug}`, undefined, { id })).status).toBe(409);

    const buyer = await buyerClient();
    const order = await buyer.call(productOrderCreate, "POST", "/api/product-orders", {
      items: [{ productId: id, qty: 1 }], contactName: "Budi Contoh", phone: "081234567890", address: "",
    });
    expect(order.status).toBe(201);
    const invId = order.json.order.invoice.id as string;
    await buyer.call(invoicePay, "POST", `/api/invoices/${invId}/pay`, { method: "qris" }, { id: invId });
    await buyer.call(invoiceSimulate, "POST", `/api/invoices/${invId}/simulate-paid`, {}, { id: invId });

    const dl = await buyer.call(productDownload, "GET", `/api/product-orders/${order.json.order.id}/download/${slug}`, undefined, { id: order.json.order.id, file: slug });
    expect(dl.status).toBe(200);
    expect(dl.headers.get("content-type")).toBe("application/pdf");
    expect(String(dl.json).slice(0, 5)).toBe("%PDF-");
  });

  it("konsultan terverifikasi mengajukan modul digital, dikurasi admin, dan menerima bagi hasil 90% saat terjual", async () => {
    const admin = await adminClient();
    const author = new TestClient();
    expect((await author.call(register, "POST", "/api/auth/register", { name: "Rina Penulis", email: uniqueEmail("penulis"), phone: "081234567890", password: PASSWORD, role: "konsultan" })).status).toBe(201);
    const saved = await author.call(saveConsultant, "PUT", "/api/consultants/me", {
      name: "Rina Penulis", title: "Konsultan Keuangan", categories: ["keuangan"], experienceYears: 5, priceIdr: 150000,
      city: "Jakarta", online: true, inPerson: false, bio: "Membantu UMKM menyusun pembukuan sederhana dan pajak usaha.",
      expertise: ["Pembukuan"], days: [1, 2, 3], slots: ["09:00"], credentialsNote: "Akuntan beregister pengalaman 5 tahun.",
    });
    const consultantId = saved.json.consultant.id as string;
    await author.call(saveConsultantPhoto, "PUT", "/api/consultants/me/photo", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" });
    await author.call(saveSettings, "PUT", "/api/consultants/me/settings", {
      acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 4, intakePrompt: "",
      legalName: "Rina Penulis", identityNumber: "3171010101920002", bankName: "BRI", bankAccountNumber: "0987654321", bankAccountHolder: "Rina Penulis",
    });
    await author.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=ktp&label=KTP", undefined, {}, { raw: PNG as unknown as BodyInit, contentType: "image/png" });
    await author.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Rina", undefined, {}, { raw: PDF_SAMPLE as unknown as BodyInit, contentType: "application/pdf" });
    await author.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=sertifikat&label=Sertifikat+Rina", undefined, {}, { raw: PDF_SAMPLE as unknown as BodyInit, contentType: "application/pdf" });
    expect((await admin.call(adminDecideConsultant, "POST", `/api/admin/consultants/${consultantId}`, { action: "approve" }, { id: consultantId })).status).toBe(200);

    const created = await author.call(portalProductCreate, "POST", "/api/portal/products", {
      ...NEW_PRODUCT, title: "Modul Pajak UMKM Praktis", kind: "digital", priceIdr: 100000, published: false,
    });
    expect(created.status).toBe(201);
    const bookId = created.json.product.id as string;
    expect(created.json.product.approvalStatus).toBe("pending");

    const upFile = await author.call(portalDigitalUpload, "POST", `/api/portal/products/${bookId}/files?label=Modul+Pajak`, undefined, { id: bookId }, { raw: PDF_SAMPLE as unknown as BodyInit, contentType: "application/pdf" });
    expect(upFile.status).toBe(201);
    const upBook = await author.call(portalProductUpdate, "PUT", `/api/portal/products/${bookId}`, { ...NEW_PRODUCT, title: "Modul Pajak UMKM Praktis", priceIdr: 100000, published: true }, { id: bookId });
    expect(upBook.status).toBe(200);
    expect((await author.call(portalProducts, "GET", "/api/portal/products")).json.products).toHaveLength(1);

    // Belum tampil publik sebelum disetujui Admin
    expect(((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string }[]).some((item) => item.id === bookId)).toBe(false);
    expect((await admin.call(adminProductApproval, "POST", `/api/admin/products/${bookId}/approval`, { action: "approve" }, { id: bookId })).status).toBe(200);
    expect(((await new TestClient().call(productsList, "GET", "/api/products")).json.products as { id: string }[]).some((item) => item.id === bookId)).toBe(true);

    // Penulis dilarang membeli bukunya sendiri
    expect((await author.call(productOrderCreate, "POST", "/api/product-orders", { items: [{ productId: bookId, qty: 1 }], contactName: "Rina", phone: "08123456789", address: "" })).status).toBe(403);

    // Pembeli membeli modul Rp100.000 -> 90% (Rp90.000) masuk ke Saldo Siap Cair penulis
    const buyer = await buyerClient();
    const order = await buyer.call(productOrderCreate, "POST", "/api/product-orders", { items: [{ productId: bookId, qty: 1 }], contactName: "Budi", phone: "08123456789", address: "" });
    const invId = order.json.order.invoice.id as string;
    await buyer.call(invoicePay, "POST", `/api/invoices/${invId}/pay`, { method: "qris" }, { id: invId });
    await buyer.call(invoiceSimulate, "POST", `/api/invoices/${invId}/simulate-paid`, {}, { id: invId });

    const wallet = (await author.call(getWallet, "GET", "/api/portal/wallet")).json.wallet;
    expect(wallet.availableIdr).toBe(90000);
    expect(wallet.completedBookSales).toBe(1);
  });
});
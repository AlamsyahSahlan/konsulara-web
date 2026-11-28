// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import KeranjangPage from "@/app/toko/keranjang/page";
import TokoPage from "@/app/toko/page";
import { AuthProvider } from "@/features/platform/auth-context";
import { CART_STORAGE_KEY, addToCart, cartCount, cartQuote, clearCart, getCartLines, parseCart, removeFromCart, setCartQty } from "@/features/sinara/cart";
import { CartView } from "@/features/sinara/cart-view";
import { ProductDetail } from "@/features/sinara/product-detail";
import { ProductPage } from "@/features/sinara/product-page";
import {
  FREE_SHIPPING_FROM_IDR, PRODUCT_CART_LIMIT, PRODUCT_CATEGORIES, PRODUCT_QTY_MAX, SEED_PRODUCTS, SHIPPING_FLAT_IDR, canTransitionProductOrder, findDigitalFile,
  normalizeShopeeUrl, quoteOrder, validateProductOrder, type ProductItem,
} from "@/features/sinara/products";
import { parseShopCategory, parseShopKind, parseShopSort, searchShop, shopCategoryCounts, shopHref } from "@/features/sinara/shop";

const PRODUCTS: readonly ProductItem[] = SEED_PRODUCTS;
const find = (id: string) => PRODUCTS.find((item) => item.id === id);
const need = (id: string) => find(id)!;

const route = vi.hoisted(() => ({ search: "" }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/toko",
  useRouter: () => ({ push: router.push, replace: router.replace }),
  useSearchParams: () => new URLSearchParams(route.search),
}));

const api = vi.hoisted(() => ({ routes: new Map<string, (body: unknown) => unknown>(), calls: [] as { key: string; body: unknown }[] }));
const USER = { id: "u1", email: "budi@contoh.test", name: "Budi Contoh", phone: null, role: "pebisnis", createdAt: "2026-10-01T00:00:00.000Z" };
const signIn = (user: Record<string, unknown> = USER) => api.routes.set("GET /api/auth/me", () => ({ user, unread: 0 }));
const serveProducts = (list: readonly ProductItem[] = PRODUCTS) => api.routes.set("GET /api/products", () => ({ products: list }));

beforeEach(() => {
  window.localStorage.clear();
  clearCart();
  route.search = "";
  router.push.mockClear();
  api.routes.clear();
  api.calls.length = 0;
  api.routes.set("GET /api/auth/me", () => ({ user: null, unread: 0 }));
  serveProducts();
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    api.calls.push({ key, body });
    const handler = api.routes.get(key);
    if (!handler) return Response.json({ error: { code: "NOT_FOUND", message: `Tidak ada pengendali untuk ${key}` } }, { status: 404 });
    const result = handler(body);
    return result instanceof Response ? result : Response.json(result);
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("katalog produk bawaan", () => {
  it("setiap produk punya harga, ID unik, kategori yang ada, dan berkas digital yang sesuai jenisnya", () => {
    expect(new Set(PRODUCTS.map((item) => item.id)).size).toBe(PRODUCTS.length);
    for (const product of PRODUCTS) {
      expect(product.priceIdr).toBeGreaterThan(0);
      expect(PRODUCT_CATEGORIES.some((item) => item.id === product.category)).toBe(true);
      expect(product.highlights.length).toBeGreaterThanOrEqual(3);
      if (product.kind === "digital") expect(product.files.length).toBeGreaterThan(0);
      else expect(product.files).toEqual([]);
    }
    expect(PRODUCTS.some((item) => item.kind === "fisik")).toBe(true);
    expect(PRODUCTS.some((item) => item.kind === "digital")).toBe(true);
    expect(findDigitalFile("kalkulator-hpp")?.format).toBe("csv");
    expect(findDigitalFile("tidak-ada")).toBeUndefined();
  });

  it("buku tersedia di keempat kategori, hanya satu e-book, dan berkas unduhannya terdaftar", () => {
    for (const category of PRODUCT_CATEGORIES) expect(PRODUCTS.filter((item) => item.category === category.id).length).toBeGreaterThanOrEqual(3);
    expect(PRODUCTS.filter((item) => item.kind === "digital").map((item) => item.id)).toEqual(["ebook-mulai-usaha"]);
    expect(PRODUCTS.some((item) => /konsultan/i.test(item.title))).toBe(true);
    expect(PRODUCTS.every((item) => item.specs.some((spec) => spec.label === "Penulis"))).toBe(true);
  });
});

describe("tautan Shopee", () => {
  it("hanya menerima https ke domain Shopee, dan kosong berarti tanpa tautan", () => {
    expect(normalizeShopeeUrl("")).toBe("");
    expect(normalizeShopeeUrl("  ")).toBe("");
    expect(normalizeShopeeUrl("https://shopee.co.id/toko-saya/produk-1")).toBe("https://shopee.co.id/toko-saya/produk-1");
    expect(normalizeShopeeUrl("https://shope.ee/abc123")).toBe("https://shope.ee/abc123");
    expect(normalizeShopeeUrl("https://www.shopee.com/produk")).toContain("shopee.com");
    expect(normalizeShopeeUrl("http://shopee.co.id/x")).toBeNull();
    expect(normalizeShopeeUrl("https://shopee.co.id.jahat.com/x")).toBeNull();
    expect(normalizeShopeeUrl("https://jahat.com/shopee.co.id")).toBeNull();
    expect(normalizeShopeeUrl("https://user:pw@shopee.co.id/x")).toBeNull();
    expect(normalizeShopeeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeShopeeUrl("bukan url")).toBeNull();
  });
});

describe("hitungan pesanan", () => {
  it("barang digital tanpa ongkir, barang fisik di bawah batas kena ongkir, dan gratis ongkir di atas batas", () => {
    expect(quoteOrder([{ productId: "ebook-mulai-usaha", qty: 2 }], find)).toMatchObject({ subtotalIdr: 118000, shippingIdr: 0, totalIdr: 118000, hasPhysical: false, hasDigital: true });
    expect(quoteOrder([{ productId: "rencana-bisnis-satu-halaman", qty: 1 }], find)).toMatchObject({ subtotalIdr: 69000, shippingIdr: SHIPPING_FLAT_IDR, totalIdr: 69000 + SHIPPING_FLAT_IDR, hasPhysical: true });
    const free = quoteOrder([{ productId: "harga-jual-titik-impas", qty: 2 }], find);
    expect(free.subtotalIdr).toBe(FREE_SHIPPING_FROM_IDR);
    expect(free.shippingIdr).toBe(0);
  });

  it("e-book tidak membebaskan ongkir buku cetak, dan produk tak dikenal diabaikan", () => {
    expect(quoteOrder([{ productId: "ebook-mulai-usaha", qty: 3 }, { productId: "rencana-bisnis-satu-halaman", qty: 1 }], find).shippingIdr).toBe(SHIPPING_FLAT_IDR);
    expect(quoteOrder([{ productId: "hilang", qty: 3 }], find).totalIdr).toBe(0);
  });

  it("validasi: keranjang, jumlah, duplikat, nama, telepon, dan alamat hanya untuk barang fisik", () => {
    const contact = { contactName: "Budi", phone: "0812 3456 7890", address: "" };
    const check = (items: { productId: string; qty: number }[], extra = {}) => validateProductOrder(items, { ...contact, ...extra }, find);
    expect(check([])).toContain("kosong");
    expect(check([{ productId: "hilang", qty: 1 }])).toContain("tidak ditemukan");
    expect(check([{ productId: "ebook-mulai-usaha", qty: 0 }])).toContain("Jumlah");
    expect(check([{ productId: "ebook-mulai-usaha", qty: PRODUCT_QTY_MAX + 1 }])).toContain("Jumlah");
    expect(check([{ productId: "ebook-mulai-usaha", qty: 1 }, { productId: "ebook-mulai-usaha", qty: 1 }])).toContain("dua kali");
    expect(check([{ productId: "ebook-mulai-usaha", qty: 1 }], { contactName: "B" })).toContain("Nama");
    expect(check([{ productId: "ebook-mulai-usaha", qty: 1 }], { phone: "12ab" })).toContain("telepon");
    expect(check([{ productId: "ebook-mulai-usaha", qty: 1 }])).toBeNull();
    expect(check([{ productId: "rencana-bisnis-satu-halaman", qty: 1 }])).toContain("alamat");
    expect(check([{ productId: "rencana-bisnis-satu-halaman", qty: 1 }], { address: "Jl. Mawar 5, Makassar 90111" })).toBeNull();
  });

  it("alur status pesanan produk", () => {
    expect(canTransitionProductOrder("diproses", "dikirim")).toBe(true);
    expect(canTransitionProductOrder("dikirim", "dibatalkan")).toBe(false);
    expect(canTransitionProductOrder("selesai", "diproses")).toBe(false);
  });
});

describe("pencarian toko", () => {
  const base = { q: "", category: "all", sort: "relevan", kind: "all" } satisfies Parameters<typeof searchShop>[0];
  const search = (query: Partial<Parameters<typeof searchShop>[0]> = {}) => searchShop({ ...base, ...query }, PRODUCTS);

  it("tanpa filter menampilkan semua buku sesuai urutan katalog", () => {
    expect(search().map((item) => item.id)).toEqual(PRODUCTS.map((item) => item.id));
  });

  it("mencari di judul, ringkasan, dan keunggulan; semua kata harus cocok; huruf besar tidak berpengaruh", () => {
    expect(search({ q: "ARUS KAS" }).map((item) => item.id)).toContain("arus-kas-tidak-misterius");
    expect(search({ q: "titik impas" }).map((item) => item.id)).toContain("harga-jual-titik-impas");
    expect(search({ q: "kas zzzqqq" })).toEqual([]);
    expect(search({ q: "   " })).toHaveLength(PRODUCTS.length);
  });

  it("memfilter kategori dan jenis, dan mengurutkan harga", () => {
    const keuangan = search({ category: "keuangan" });
    expect(keuangan.length).toBe(shopCategoryCounts(PRODUCTS).keuangan);
    expect(keuangan.every((item) => item.category === "keuangan")).toBe(true);
    expect(search({ kind: "digital" }).every((item) => item.kind === "digital")).toBe(true);
    expect(search({ kind: "digital", category: "keuangan" })).toEqual([]);
    const cheap = search({ sort: "termurah" }).map((item) => item.priceIdr);
    expect(cheap).toEqual([...cheap].sort((a, b) => a - b));
    const pricey = search({ sort: "termahal" }).map((item) => item.priceIdr);
    expect(pricey).toEqual([...pricey].sort((a, b) => b - a));
  });

  it("parameter URL yang aneh jatuh ke nilai bawaan, dan tautan hanya memuat filter yang aktif", () => {
    expect(parseShopCategory("xyz")).toBe("all");
    expect(parseShopSort(null)).toBe("relevan");
    expect(parseShopKind("fisik")).toBe("fisik");
    expect(parseShopKind("aneh")).toBe("all");
    expect(shopHref({ q: "  kas ", category: "keuangan", sort: "termurah", kind: "fisik" })).toBe("/toko?q=kas&kategori=keuangan&jenis=fisik&urut=termurah");
    expect(shopHref({ category: "all", sort: "relevan", kind: "all" })).toBe("/toko");
  });
});

describe("keranjang", () => {
  it("menambah, menambah jumlah, mengatur jumlah, menghapus, dan menyimpan ke penyimpanan peramban", () => {
    expect(addToCart("harga-jual-titik-impas")).toBe("added");
    expect(addToCart("harga-jual-titik-impas", 2)).toBe("increased");
    expect(getCartLines()).toEqual([{ id: "harga-jual-titik-impas", qty: 3 }]);
    expect(JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]")).toEqual([{ id: "harga-jual-titik-impas", qty: 3 }]);
    setCartQty("harga-jual-titik-impas", 99);
    expect(getCartLines()[0]?.qty).toBe(PRODUCT_QTY_MAX);
    expect(addToCart("harga-jual-titik-impas")).toBe("max");
    setCartQty("harga-jual-titik-impas", 0);
    expect(getCartLines()).toEqual([]);
    addToCart("harga-jual-titik-impas");
    removeFromCart("harga-jual-titik-impas");
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("dibatasi jenisnya", () => {
    for (const product of PRODUCTS.slice(0, PRODUCT_CART_LIMIT)) expect(addToCart(product.id)).toBe("added");
    expect(addToCart(PRODUCTS[PRODUCT_CART_LIMIT]?.id ?? "")).toBe("full");
    expect(getCartLines()).toHaveLength(PRODUCT_CART_LIMIT);
  });

  it("data keranjang yang rusak dibuang, jumlah dibatasi, dan harga selalu dari katalog", () => {
    expect(parseCart("bukan json")).toEqual([]);
    expect(parseCart(JSON.stringify({ a: 1 }))).toEqual([]);
    expect(parseCart(JSON.stringify([{ id: "harga-jual-titik-impas", qty: 2 }, { id: "harga-jual-titik-impas", qty: 5 }, { id: "sop-dan-tim", qty: 1.5 }, 7, null, { id: "ebook-mulai-usaha", qty: 500 }])))
      .toEqual([{ id: "harga-jual-titik-impas", qty: 2 }, { id: "ebook-mulai-usaha", qty: PRODUCT_QTY_MAX }]);
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([{ id: "harga-jual-titik-impas", qty: 1, priceIdr: 1 }, { id: "sudah-dihapus", qty: 1 }]));
    expect(cartQuote(getCartLines(), find).totalIdr).toBe(75000 + SHIPPING_FLAT_IDR);
    expect(cartCount(getCartLines())).toBe(2);
  });
});

describe("halaman Toko", () => {
  const loaded = () => screen.findAllByRole("button", { name: /ke keranjang$/ });

  it("menampilkan banner, kategori, dan kartu untuk semua produk dengan gambar, harga, dan tombol", async () => {
    render(<TokoPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Toko Konsulara" })).toBeTruthy();
    expect(screen.getByRole("search")).toBeTruthy();
    expect(await loaded()).toHaveLength(PRODUCTS.length);
    const categories = within(screen.getByRole("heading", { name: "Kategori" }).closest("section") as HTMLElement);
    expect(categories.getAllByRole("link")).toHaveLength(PRODUCT_CATEGORIES.length + 1);
    expect(categories.queryByRole("link", { name: "Lihat Semua" })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(`${PRODUCTS.length} buku`);
    expect(screen.getAllByRole("link", { name: /^Lihat detail/ })).toHaveLength(PRODUCTS.length);
    expect(document.querySelectorAll('article svg[viewBox="0 0 200 150"]')).toHaveLength(PRODUCTS.length);
    expect(screen.getAllByText("Unduh langsung").length).toBe(PRODUCTS.filter((item) => item.kind === "digital").length);
    expect(screen.queryByRole("link", { name: /di Shopee/ })).toBeNull();
  });

  it("memakai foto unggahan admin sebagai pengganti ilustrasi, dan menampilkan tombol Shopee yang aman", async () => {
    const custom: ProductItem[] = PRODUCTS.map((item) => (item.id === "harga-jual-titik-impas"
      ? { ...item, photoUrl: "/api/products/kotak-kraft/photo?v=1", shopeeUrl: "https://shopee.co.id/toko-saya/kotak-1" }
      : item));
    serveProducts(custom);
    render(<TokoPage />);
    await loaded();
    expect(document.querySelectorAll('article img[src="/api/products/kotak-kraft/photo?v=1"]')).toHaveLength(1);
    expect(document.querySelectorAll('article svg[viewBox="0 0 200 150"]')).toHaveLength(PRODUCTS.length - 1);
    const link = screen.getByRole("link", { name: "Beli Menetapkan Harga Jual dan Menghitung Titik Impas di Shopee (tab baru)" });
    expect(link.getAttribute("href")).toBe("https://shopee.co.id/toko-saya/kotak-1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("menampilkan keadaan memuat lalu pesan galat bila katalog gagal dimuat", async () => {
    api.routes.set("GET /api/products", () => Response.json({ error: { code: "INTERNAL", message: "Server sedang bermasalah." } }, { status: 500 }));
    render(<TokoPage />);
    expect(screen.getByText("Memuat buku...", { selector: "p:not([role])" })).toBeTruthy();
    expect(await screen.findByText("Server sedang bermasalah.")).toBeTruthy();
  });

  it("membaca pencarian, kategori, dan jenis dari URL", async () => {
    route.search = "q=marketplace&kategori=pemasaran&jenis=fisik";
    render(<TokoPage />);
    expect(await loaded()).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toContain("1 buku");
    expect((screen.getByLabelText("Cari buku bisnis") as HTMLInputElement).value).toBe("marketplace");
  });

  it("menampilkan keadaan kosong dengan jalan keluar ketika tidak ada yang cocok", async () => {
    route.search = "q=zzzqqq";
    render(<TokoPage />);
    expect(await screen.findByText("Belum ada buku yang cocok")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat semua buku" }).getAttribute("href")).toBe("/toko");
  });

  it("mengirim pencarian, jenis, dan urutan ke URL", async () => {
    route.search = "kategori=keuangan";
    render(<TokoPage />);
    await loaded();
    fireEvent.change(screen.getByLabelText("Cari buku bisnis"), { target: { value: "harga" } });
    fireEvent.submit(screen.getByRole("search"));
    expect(router.push).toHaveBeenLastCalledWith("/toko?q=harga&kategori=keuangan");
    fireEvent.change(screen.getByLabelText("Urutkan"), { target: { value: "termurah" } });
    expect(router.push).toHaveBeenLastCalledWith("/toko?kategori=keuangan&urut=termurah");
    fireEvent.change(screen.getByLabelText("Jenis"), { target: { value: "fisik" } });
    expect(router.push).toHaveBeenLastCalledWith("/toko?kategori=keuangan&jenis=fisik");
  });

  it("menambah ke keranjang mengubah tombol dan memberi kabar tanpa tombol keranjang dobel", async () => {
    render(<TokoPage />);
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "Tambah Menetapkan Harga Jual dan Menghitung Titik Impas ke keranjang" }));
    expect(screen.getByRole("alert").textContent).toContain("ditambahkan ke keranjang");
    expect(screen.getByRole("link", { name: "Menetapkan Harga Jual dan Menghitung Titik Impas sudah di keranjang, buka keranjang" }).getAttribute("href")).toBe("/toko/keranjang");
    expect(getCartLines()).toEqual([{ id: "harga-jual-titik-impas", qty: 1 }]);
  });

  it("memberi tahu bila keranjang penuh", async () => {
    render(<TokoPage />);
    await loaded();
    for (const product of PRODUCTS.slice(0, PRODUCT_CART_LIMIT)) fireEvent.click(screen.getByRole("button", { name: `Tambah ${product.title} ke keranjang` }));
    fireEvent.click(screen.getByRole("button", { name: `Tambah ${PRODUCTS[PRODUCT_CART_LIMIT]?.title} ke keranjang` }));
    expect(screen.getByRole("alert").textContent).toContain("Keranjang penuh");
    expect(getCartLines()).toHaveLength(PRODUCT_CART_LIMIT);
  });
});

describe("halaman detail produk", () => {
  it("menampilkan harga, keunggulan, spesifikasi, ongkir barang fisik, dan menambah sesuai jumlah", () => {
    const product = need("rencana-bisnis-satu-halaman");
    render(<ProductDetail product={product} />);
    expect(screen.getByRole("heading", { level: 1, name: product.title })).toBeTruthy();
    expect(screen.getByText("Rp69.000")).toBeTruthy();
    for (const item of product.highlights) expect(screen.getByText(item)).toBeTruthy();
    expect(screen.getByText(/Ongkos kirim Rp15\.000 per pesanan/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Shopee/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tambah jumlah" }));
    fireEvent.click(screen.getByRole("button", { name: "Tambah ke Keranjang" }));
    expect(getCartLines()).toEqual([{ id: "rencana-bisnis-satu-halaman", qty: 2 }]);
    expect(screen.getByRole("link", { name: /2 di keranjang/ })).toBeTruthy();
  });

  it("produk digital tidak menyebut ongkos kirim, dan produk bertautan Shopee menampilkan tombolnya", () => {
    render(<ProductDetail product={{ ...need("ebook-mulai-usaha"), shopeeUrl: "https://shope.ee/abc" }} />);
    expect(screen.queryByText(/Ongkos kirim/)).toBeNull();
    expect(screen.getByText("Unduh langsung setelah dibayar")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Beli E-book Panduan Mulai Usaha dari Nol di Shopee/ }).getAttribute("href")).toBe("https://shope.ee/abc");
    expect(screen.getByText(/diproses Shopee, bukan oleh Konsulara/)).toBeTruthy();
  });

  it("memuat produk dari server, dan produk yang tidak ada diberi penjelasan", async () => {
    render(<ProductPage id="harga-jual-titik-impas" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Menetapkan Harga Jual dan Menghitung Titik Impas" })).toBeTruthy();
    cleanup();
    render(<ProductPage id="tidak-ada" />);
    expect(await screen.findByText("Produk tidak ditemukan")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat Toko" }).getAttribute("href")).toBe("/toko");
  });
});

describe("halaman Keranjang", () => {
  const wrap = (node: React.ReactNode) => <AuthProvider>{node}</AuthProvider>;
  const created = { order: { id: "po-1", invoice: { id: "inv-9" } } };
  const phone = () => screen.findByLabelText("Nomor telepon");

  it("keranjang kosong mengarahkan kembali ke Toko", async () => {
    render(wrap(<KeranjangPage />));
    expect(screen.getByRole("heading", { level: 1, name: "Keranjang" })).toBeTruthy();
    expect(await screen.findByText("Keranjang masih kosong")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat Toko" }).getAttribute("href")).toBe("/toko");
  });

  it("menampilkan isi, ongkir, total, dan tamu diminta masuk dengan keranjang tetap tersimpan", async () => {
    addToCart("rencana-bisnis-satu-halaman", 2);
    addToCart("ebook-mulai-usaha");
    render(wrap(<CartView />));
    const summary = within((await screen.findByRole("heading", { name: "Ringkasan" })).closest("section") as HTMLElement);
    expect(summary.getByText("Rp197.000")).toBeTruthy();
    expect(summary.getByText("Rp15.000")).toBeTruthy();
    expect(summary.getByText("Rp212.000")).toBeTruthy();
    expect(await screen.findByText(/Masuk atau daftar dulu untuk membayar/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Masuk" }).getAttribute("href")).toBe(`/masuk?next=${encodeURIComponent("/toko/keranjang")}`);
    expect(screen.queryByRole("button", { name: /Lanjut Bayar/ })).toBeNull();
  });

  it("produk yang sudah dihapus admin tidak ikut terhitung, dan harga terbaru dari server dipakai", async () => {
    addToCart("harga-jual-titik-impas");
    addToCart("produk-dihapus");
    serveProducts(PRODUCTS.map((item) => (item.id === "harga-jual-titik-impas" ? { ...item, priceIdr: 80000 } : item)));
    render(wrap(<CartView />));
    const summary = within((await screen.findByRole("heading", { name: "Ringkasan" })).closest("section") as HTMLElement);
    expect(summary.getByText("Rp95.000")).toBeTruthy();
    expect(screen.queryByText("produk-dihapus")).toBeNull();
  });

  it("mengubah jumlah dan menghapus produk", async () => {
    addToCart("rencana-bisnis-satu-halaman");
    addToCart("harga-jual-titik-impas");
    render(wrap(<CartView />));
    fireEvent.click(await screen.findByRole("button", { name: "Tambah jumlah Rencana Bisnis Satu Halaman: Menyusun Strategi Tanpa Dokumen Tebal" }));
    expect(getCartLines().find((line) => line.id === "rencana-bisnis-satu-halaman")?.qty).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Hapus Menetapkan Harga Jual dan Menghitung Titik Impas dari keranjang" }));
    expect(getCartLines()).toEqual([{ id: "rencana-bisnis-satu-halaman", qty: 2 }]);
  });

  it("validasi: nama, telepon, dan alamat diperiksa sebelum ada pesanan yang dikirim", async () => {
    signIn();
    addToCart("rencana-bisnis-satu-halaman");
    render(wrap(<CartView />));
    fireEvent.click(await screen.findByRole("button", { name: /Lanjut Bayar/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("telepon");
    fireEvent.change(screen.getByLabelText("Nomor telepon"), { target: { value: "081234567890" } });
    fireEvent.click(screen.getByRole("button", { name: /Lanjut Bayar/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("alamat");
    expect(api.calls.some((call) => call.key === "POST /api/product-orders")).toBe(false);
  });

  it("barang fisik: mengirim item, kontak, dan alamat, mengosongkan keranjang, lalu membuka invoice", async () => {
    signIn();
    api.routes.set("POST /api/product-orders", () => created);
    addToCart("rencana-bisnis-satu-halaman", 2);
    render(wrap(<CartView />));
    fireEvent.change(await phone(), { target: { value: "081234567890" } });
    fireEvent.change(screen.getByLabelText("Alamat pengiriman"), { target: { value: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111" } });
    fireEvent.click(screen.getByRole("button", { name: /Lanjut Bayar/ }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/invoice/inv-9"));
    expect(api.calls.at(-1)?.body).toEqual({
      items: [{ productId: "rencana-bisnis-satu-halaman", qty: 2 }], contactName: "Budi Contoh", phone: "081234567890", address: "Jl. Mawar No. 5, Kel. Melati, Makassar 90111",
    });
    expect(getCartLines()).toEqual([]);
  });

  it("hanya produk digital: tidak meminta alamat dan tidak mengirim alamat", async () => {
    signIn();
    api.routes.set("POST /api/product-orders", () => created);
    addToCart("ebook-mulai-usaha");
    render(wrap(<CartView />));
    fireEvent.change(await phone(), { target: { value: "081234567890" } });
    expect(screen.queryByLabelText("Alamat pengiriman")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Lanjut Bayar/ }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/invoice/inv-9"));
    expect((api.calls.at(-1)?.body as { address: string }).address).toBe("");
  });

  it("kegagalan dari server ditampilkan dan keranjang tetap ada", async () => {
    signIn();
    api.routes.set("POST /api/product-orders", () => Response.json({ error: { code: "RATE_LIMITED", message: "Terlalu banyak pesanan dalam satu jam." } }, { status: 429 }));
    addToCart("ebook-mulai-usaha");
    render(wrap(<CartView />));
    fireEvent.change(await phone(), { target: { value: "081234567890" } });
    fireEvent.click(screen.getByRole("button", { name: /Lanjut Bayar/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("Terlalu banyak pesanan");
    expect(router.push).not.toHaveBeenCalled();
    expect(getCartLines()).toEqual([{ id: "ebook-mulai-usaha", qty: 1 }]);
  });

  it("akun admin tidak dapat berbelanja dari keranjang", async () => {
    signIn({ ...USER, role: "admin" });
    addToCart("ebook-mulai-usaha");
    render(wrap(<CartView />));
    expect(await screen.findByText("Akun admin tidak dapat berbelanja")).toBeTruthy();
  });
});

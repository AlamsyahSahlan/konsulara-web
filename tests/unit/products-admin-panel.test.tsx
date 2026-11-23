// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ProductsAdminPanel } from "@/features/admin/products-panel";
import { SEED_PRODUCTS, type ProductItem } from "@/features/sinara/products";

const calls: { key: string; body: unknown }[] = [];
const routes = new Map<string, (body: unknown) => unknown>();
const withPhoto: ProductItem[] = SEED_PRODUCTS.map((item) => (item.id === "harga-jual-titik-impas" ? { ...item, photoUrl: "/api/products/harga-jual-titik-impas/photo?v=1", shopeeUrl: "https://shopee.co.id/x/1", published: false } : { ...item, published: true }));

beforeEach(() => {
  calls.length = 0;
  routes.clear();
  routes.set("GET /api/admin/products", () => ({ products: withPhoto }));
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    calls.push({ key, body });
    const handler = routes.get(key);
    if (!handler) return Response.json({ error: { code: "NOT_FOUND", message: `Tidak ada pengendali untuk ${key}` } }, { status: 404 });
    return Response.json(handler(body));
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("panel produk toko (admin)", () => {
  it("menampilkan produk dengan status tampil, jenis, foto, dan Shopee", async () => {
    render(<ProductsAdminPanel />);
    expect(await screen.findByText("Menetapkan Harga Jual dan Menghitung Titik Impas")).toBeTruthy();
    expect(screen.getAllByText("Disembunyikan")).toHaveLength(1);
    expect(screen.getAllByText("Foto sendiri")).toHaveLength(1);
    expect(screen.getAllByText("Sampul otomatis")).toHaveLength(SEED_PRODUCTS.length - 1);
    expect(screen.getByText("Shopee")).toBeTruthy();
  });

  it("menambah buku cetak: harga berformat titik diubah jadi angka, baris diubah jadi daftar (spesifikasi tanpa isi dibuang), dan kind dikirim fisik", async () => {
    routes.set("POST /api/admin/products", () => ({ product: { id: "pita" } }));
    render(<ProductsAdminPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Tambah buku" }));
    fireEvent.change(screen.getByLabelText("Judul buku"), { target: { value: "Buku Uji: Subjudul" } });
    fireEvent.change(screen.getByLabelText("Harga (Rp)"), { target: { value: "18.000" } });
    fireEvent.change(screen.getByLabelText("Deskripsi singkat"), { target: { value: "Pita satin untuk mengikat kotak." } });
    fireEvent.change(screen.getByLabelText("Keunggulan (satu baris satu poin)"), { target: { value: "Lebar 2 cm\n\n Panjang 10 m " } });
    fireEvent.change(screen.getByLabelText("Spesifikasi (satu baris, format Nama: isi)"), { target: { value: "Warna: Krem: muda\nBerat" } });
    fireEvent.change(screen.getByLabelText("Tautan Shopee (opsional)"), { target: { value: "https://shope.ee/abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(calls.some((call) => call.key === "POST /api/admin/products")).toBe(true));
    expect(calls.find((call) => call.key === "POST /api/admin/products")?.body).toEqual({
      title: "Buku Uji: Subjudul", category: "memulai", priceIdr: 18000, summary: "Pita satin untuk mengikat kotak.", highlights: ["Lebar 2 cm", "Panjang 10 m"],
      specs: [{ label: "Warna", value: "Krem: muda" }], badge: "", shopeeUrl: "https://shope.ee/abc", published: true, kind: "fisik",
    });
  });

  it("mengubah produk: formulir terisi dari data, dan menampilkan galat server", async () => {
    render(<ProductsAdminPanel />);
    const card = (await screen.findByText("Menetapkan Harga Jual dan Menghitung Titik Impas")).closest("li") as HTMLElement;
    fireEvent.click(card.querySelector("button") as HTMLButtonElement);
    expect((screen.getByLabelText("Harga (Rp)") as HTMLInputElement).value).toBe("75000");
    expect((screen.getByLabelText("Tautan Shopee (opsional)") as HTMLInputElement).value).toBe("https://shopee.co.id/x/1");
    expect((screen.getByLabelText("Tampil di toko") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Tidak ada pengendali");
  });
});

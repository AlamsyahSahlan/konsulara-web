import { PRODUCT_CATEGORIES, findProductCategory, type ProductCategoryId, type ProductItem, type ProductKind } from "@/features/sinara/products";

// Toko Konsulara (padanan Alodokter Shop) menjual produk digital dan barang fisik untuk pemilik usaha.
// Jasa konsultan tetap ada di menu Jasa.
export type ShopSort = "relevan" | "termurah" | "termahal";
export type ShopKind = ProductKind | "all";
export type ShopCategory = ProductCategoryId | "all";

export const SHOP_SORTS: readonly { value: ShopSort; label: string }[] = [
  { value: "relevan", label: "Paling sesuai" },
  { value: "termurah", label: "Harga terendah" },
  { value: "termahal", label: "Harga tertinggi" },
];

export const SHOP_KINDS: readonly { value: ShopKind; label: string }[] = [
  { value: "all", label: "Semua jenis" },
  { value: "digital", label: "Digital" },
  { value: "fisik", label: "Barang fisik" },
];

export const SHOP_QUERY_MAX = 80;

export type ShopQuery = { q: string; category: ShopCategory; sort: ShopSort; kind: ShopKind };

export function parseShopCategory(value: string | null | undefined): ShopCategory {
  return PRODUCT_CATEGORIES.find((item) => item.id === value)?.id ?? "all";
}

export function parseShopSort(value: string | null | undefined): ShopSort {
  return SHOP_SORTS.find((item) => item.value === value)?.value ?? "relevan";
}

export function parseShopKind(value: string | null | undefined): ShopKind {
  return SHOP_KINDS.find((item) => item.value === value)?.value ?? "all";
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

type Fields = { title: string; summary: string; extra: string };

function fieldsOf(product: ProductItem): Fields {
  return {
    title: normalize(product.title),
    summary: normalize(product.summary),
    extra: normalize([...product.highlights, ...product.specs.map((spec) => spec.value), findProductCategory(product.category)?.name ?? "", product.kind === "digital" ? "digital unduh" : "fisik kirim"].join(" ")),
  };
}

// Setiap kata kunci harus ditemukan di salah satu bagian. Kecocokan di judul bernilai paling tinggi.
function score(fields: Fields, tokens: readonly string[]): number {
  let total = 0;
  for (const token of tokens) {
    const hit = (fields.title.includes(token) ? 3 : 0) + (fields.summary.includes(token) ? 2 : 0) + (fields.extra.includes(token) ? 1 : 0);
    if (hit === 0) return 0;
    total += hit;
  }
  return total;
}

export function searchShop({ q, category, sort, kind }: ShopQuery, products: readonly ProductItem[]): ProductItem[] {
  const tokens = normalize(q.slice(0, SHOP_QUERY_MAX)).split(" ").filter(Boolean);
  const ranked = products
    .filter((product) => (category === "all" || product.category === category) && (kind === "all" || product.kind === kind))
    .map((product, index) => ({ product, index, relevance: tokens.length ? score(fieldsOf(product), tokens) : 1 }))
    .filter((entry) => entry.relevance > 0);
  const compare: Record<ShopSort, (a: (typeof ranked)[number], b: (typeof ranked)[number]) => number> = {
    relevan: (a, b) => b.relevance - a.relevance,
    termurah: (a, b) => a.product.priceIdr - b.product.priceIdr,
    termahal: (a, b) => b.product.priceIdr - a.product.priceIdr,
  };
  return ranked.sort((a, b) => compare[sort](a, b) || a.index - b.index).map((entry) => entry.product);
}

export function shopCategoryCounts(products: readonly ProductItem[]): Record<ShopCategory, number> {
  const counts = { all: products.length } as Record<ShopCategory, number>;
  for (const category of PRODUCT_CATEGORIES) counts[category.id] = products.filter((product) => product.category === category.id).length;
  return counts;
}

export function shopHref(query: Partial<ShopQuery>): string {
  const params = new URLSearchParams();
  const q = query.q?.trim().slice(0, SHOP_QUERY_MAX);
  if (q) params.set("q", q);
  if (query.category && query.category !== "all") params.set("kategori", query.category);
  if (query.kind && query.kind !== "all") params.set("jenis", query.kind);
  if (query.sort && query.sort !== "relevan") params.set("urut", query.sort);
  const text = params.toString();
  return text ? `/toko?${text}` : "/toko";
}

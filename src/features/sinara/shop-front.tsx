"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Check, Download, ExternalLink, LayoutGrid, Megaphone, MessagesSquare, Rocket, Search, ShoppingCart, Sparkles, Truck, Wallet } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { formatRupiah } from "@/features/sinara/consultants";
import { PRODUCT_CART_LIMIT, PRODUCT_CATEGORIES, PRODUCT_QTY_MAX, type ProductCategoryId, type ProductItem } from "@/features/sinara/products";
import { PRODUCT_PALETTE, ProductArt } from "@/features/sinara/product-art";
import {
  SHOP_KINDS, SHOP_QUERY_MAX, SHOP_SORTS, parseShopCategory, parseShopKind, parseShopSort, searchShop, shopCategoryCounts, shopHref,
  type ShopCategory, type ShopKind, type ShopSort,
} from "@/features/sinara/shop";
import { useCart } from "@/features/sinara/use-cart";
import { useProducts } from "@/features/sinara/use-products";
import type { CartAddResult } from "@/features/sinara/cart";
import { cn } from "@/lib/cn";

export const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
// Kelas tombol lengkap (bukan tambahan pada buttonVariants) agar tidak ada utilitas warna yang saling bertabrakan.
export const OUTLINE_ACCENT = (size: "sm" | "md") => cn("inline-flex items-center justify-center gap-2 rounded-md border border-accent bg-surface font-medium text-accent-strong transition-colors hover:bg-accent-soft", size === "sm" ? "min-h-9 px-3 py-1.5 text-sm" : "min-h-10 px-4 py-2 text-sm", FOCUS);
const IN_CART = cn("inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-success px-3 py-1.5 text-sm font-medium text-white", FOCUS);

const CATEGORY_ICON = { memulai: Rocket, keuangan: Wallet, pemasaran: Megaphone, konsultasi: MessagesSquare } as const;

export function KindPill({ product, className }: { product: ProductItem; className?: string }) {
  const digital = product.kind === "digital";
  const Icon = digital ? Download : Truck;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-brand shadow-sm ring-1 ring-black/5", className)}>
      <Icon aria-hidden className="size-3.5" /> {digital ? "Unduh langsung" : "Dikirim"}
    </span>
  );
}

function ShopSearch({ initial, category, sort, kind }: { initial: string; category: ShopCategory; sort: ShopSort; kind: ShopKind }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(shopHref({ q: draft, category, sort, kind }));
  }
  return (
    <form role="search" onSubmit={submit} className="flex overflow-hidden rounded-xl bg-white shadow-md">
      <label htmlFor="toko-cari" className="sr-only">Cari buku bisnis</label>
      <span className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          id="toko-cari"
          type="search"
          value={draft}
          maxLength={SHOP_QUERY_MAX}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Cari buku, misalnya harga jual, arus kas, atau konsultan"
          className="h-14 w-full bg-transparent pl-12 pr-3 text-base text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        />
      </span>
      <button type="submit" className={cn("inline-flex min-w-24 items-center justify-center gap-2 bg-accent px-6 text-base font-bold text-accent-foreground hover:bg-accent-hover sm:min-w-32", FOCUS)}>
        <Search aria-hidden className="size-5" /> Cari
      </button>
    </form>
  );
}

function CategoryGrid({ active, counts, sort, kind }: { active: ShopCategory; counts: Record<ShopCategory, number>; sort: ShopSort; kind: ShopKind }) {
  const items: { id: ShopCategory; name: string; icon: typeof LayoutGrid }[] = [
    { id: "all", name: "Semua buku", icon: LayoutGrid },
    ...PRODUCT_CATEGORIES.map(({ id, name }) => ({ id: id as ShopCategory, name, icon: CATEGORY_ICON[id] })),
  ];
  return (
    <section aria-labelledby="toko-kategori" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="toko-kategori" className="font-serif text-2xl font-semibold">Kategori</h2>
        <Link href="/toko" className={cn("rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline", FOCUS)}>Lihat Semua</Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {items.map((item) => {
          const selected = active === item.id;
          const Icon = item.icon;
          const tint = item.id === "all" ? { from: "#e8edf5", to: "#d3deee", ink: "#12325a" } : PRODUCT_PALETTE[item.id as ProductCategoryId];
          return (
            <li key={item.id}>
              <Link
                href={shopHref({ category: item.id, sort, kind })}
                aria-current={selected ? "true" : undefined}
                className={cn("flex h-full items-center gap-3 rounded-xl border bg-surface px-3 py-3 transition-shadow hover:shadow-md aria-[current=true]:border-brand aria-[current=true]:bg-brand-soft aria-[current=true]:ring-1 aria-[current=true]:ring-brand", selected ? "border-brand" : "border-border", FOCUS)}
              >
                <span aria-hidden className="inline-flex size-11 shrink-0 items-center justify-center rounded-full" style={{ background: `linear-gradient(135deg, ${tint.from}, ${tint.to})`, color: tint.ink }}>
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug">{item.name}</span>
                  <span className="block text-xs text-muted">{counts[item.id]} buku</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ShopeeLink({ product, className }: { product: ProductItem; className?: string }) {
  if (!product.shopeeUrl) return null;
  return (
    <a href={product.shopeeUrl} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Beli ${product.title} di Shopee (tab baru)`} className={cn("inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-[#ee4d2d] px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#d73f21]", FOCUS, className)}>
      <ExternalLink aria-hidden className="size-4" /> Beli di Shopee
    </a>
  );
}

export function ProductCard({ product, qty, onAdd }: { product: ProductItem; qty: number; onAdd: (product: ProductItem) => void }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-shadow hover:shadow-md">
      <Link href={`/toko/${product.id}`} tabIndex={-1} aria-hidden className="relative block">
        <ProductArt product={product} />
        {product.photoUrl ? null : <Badge tone="warning" className="absolute left-2 top-2">Contoh</Badge>}
        {product.badge ? <span className="absolute right-2 top-2 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground shadow-sm">{product.badge}</span> : null}
        <KindPill product={product} className="absolute bottom-2 left-2" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-semibold leading-snug">
          <Link href={`/toko/${product.id}`} className={cn("underline-offset-4 hover:underline", FOCUS)}>{product.title}</Link>
        </h3>
        {product.consultantName ? <p className="text-xs font-medium text-brand">Karya: {product.consultantName}</p> : null}
        <p className="line-clamp-2 text-sm text-muted">{product.summary}</p>
        <p className="mt-auto pt-1 text-lg font-bold text-brand">{formatRupiah(product.priceIdr)}</p>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/toko/${product.id}`} aria-label={`Lihat detail ${product.title}`} className={OUTLINE_ACCENT("sm")}>Lihat Detail</Link>
          {qty > 0 ? (
            <Link href="/toko/keranjang" aria-label={`${product.title} sudah di keranjang, buka keranjang`} className={IN_CART}>
              <Check aria-hidden className="size-4" /> Di Keranjang ({qty})
            </Link>
          ) : (
            <Button size="sm" aria-label={`Tambah ${product.title} ke keranjang`} onClick={() => onAdd(product)}>
              <ShoppingCart aria-hidden className="size-4" /> Keranjang
            </Button>
          )}
        </div>
        <ShopeeLink product={product} />
      </div>
    </article>
  );
}

export function CartLink({ count, className }: { count: number; className?: string }) {
  return (
    <Link
      href="/toko/keranjang"
      aria-label={count > 0 ? `Keranjang, ${count} barang` : "Keranjang kosong"}
      className={cn("inline-flex min-h-10 items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover", FOCUS, className)}
    >
      <ShoppingCart aria-hidden className="size-4" />
      <span>Keranjang</span>
      {count > 0 ? <span aria-hidden className="min-w-5 rounded-full bg-brand px-1.5 text-center text-xs font-bold leading-5 text-white">{count}</span> : null}
    </Link>
  );
}

export function addNotice(title: string, result: CartAddResult): string {
  if (result === "added" || result === "increased") return `${title} ditambahkan ke keranjang.`;
  if (result === "max") return `Jumlah maksimal ${PRODUCT_QTY_MAX} untuk satu buku.`;
  return `Keranjang penuh. Satu pesanan maksimal ${PRODUCT_CART_LIMIT} judul buku.`;
}

// Etalase toko: banner pencarian, kategori, kartu produk, dan keranjang. Filter tersimpan di URL agar hasil bisa dibagikan.
export function ShopFront() {
  const params = useSearchParams();
  const router = useRouter();
  const { products, error: loadError, find } = useProducts();
  const cart = useCart(find);
  const [notice, setNotice] = useState<string | null>(null);
  const q = (params.get("q") ?? "").slice(0, SHOP_QUERY_MAX);
  const category = parseShopCategory(params.get("kategori"));
  const sort = parseShopSort(params.get("urut"));
  const kind = parseShopKind(params.get("jenis"));
  const results = useMemo(() => searchShop({ q, category, sort, kind }, products ?? []), [q, category, sort, kind, products]);
  const counts = useMemo(() => shopCategoryCounts(products ?? []), [products]);
  const filtered = q.trim() !== "" || category !== "all" || kind !== "all";
  const categoryName = PRODUCT_CATEGORIES.find((item) => item.id === category)?.name;

  function add(product: ProductItem) {
    setNotice(addNotice(product.title, cart.add(product.id)));
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="toko-judul" className="overflow-hidden rounded-2xl bg-brand px-5 py-7 text-white shadow-md sm:px-8 sm:py-9">
        <nav aria-label="Jejak halaman" className="text-sm text-white/80">
          <Link href="/" className="underline-offset-4 hover:underline">Beranda</Link> / {filtered ? <Link href="/toko" className="underline-offset-4 hover:underline">Toko</Link> : <span aria-current="page">Toko</span>}
          {filtered ? <> / <span aria-current="page">{q.trim() ? "Hasil pencarian" : categoryName ?? "Hasil"}</span></> : null}
        </nav>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 id="toko-judul" className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Toko Konsulara</h1>
            <p className="mt-1 text-lg text-white/90">Buku konsultasi dan pengembangan bisnis pilihan kurasi admin</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-medium ring-1 ring-white/30">
              <Sparkles aria-hidden className="size-4 text-[#e9c36e]" /> Gratis ongkir untuk belanja buku cetak mulai Rp150.000
            </p>
            <CartLink count={cart.count} />
          </div>
        </div>
        <div className="mt-6">
          <ShopSearch key={q} initial={q} category={category} sort={sort} kind={kind} />
        </div>
      </section>

      <CategoryGrid active={category} counts={counts} sort={sort} kind={kind} />

      <section aria-labelledby="toko-hasil" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="toko-hasil" className="font-serif text-2xl font-semibold">{filtered ? "Hasil" : "Semua Buku"}</h2>
            <p role="status" className="text-sm text-muted">
              {!products ? <>Memuat buku...</> : filtered
                ? <>Menampilkan <strong className="text-accent-strong">{results.length} buku</strong>{q.trim() ? <> terkait &quot;{q.trim()}&quot;</> : categoryName ? <> kategori {categoryName}</> : null}</>
                : <>{results.length} buku tersedia</>}
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-3 sm:w-auto">
            <div className="w-full sm:w-44">
              <label htmlFor="toko-jenis" className="mb-1 block text-xs font-medium text-muted">Jenis</label>
              <Select id="toko-jenis" value={kind} options={SHOP_KINDS} onChange={(event) => router.push(shopHref({ q, category, sort, kind: parseShopKind(event.target.value) }))} />
            </div>
            <div className="w-full sm:w-48">
              <label htmlFor="toko-urut" className="mb-1 block text-xs font-medium text-muted">Urutkan</label>
              <Select id="toko-urut" value={sort} options={SHOP_SORTS} onChange={(event) => router.push(shopHref({ q, category, sort: parseShopSort(event.target.value), kind }))} />
            </div>
          </div>
        </div>
        {notice ? <p role="alert" className="rounded-md border border-success/40 bg-success-soft px-3 py-2 text-sm text-success">{notice}</p> : null}
        {!products ? (
          loadError ? <Alert tone="error" title={loadError} /> : <p className="text-sm text-muted">Memuat buku...</p>
        ) : results.length === 0 ? (
          <EmptyState
            title="Belum ada buku yang cocok"
            description="Coba kata kunci lain atau pilih kategori berbeda."
            action={<Link href="/toko" className={buttonVariants({ variant: "secondary" })}>Lihat semua buku</Link>}
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {results.map((product) => <li key={product.id} className="flex"><div className="w-full"><ProductCard product={product} qty={cart.qtyOf(product.id)} onAdd={add} /></div></li>)}
          </ul>
        )}
      </section>

      <section aria-labelledby="toko-bantuan" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="min-w-0 space-y-1">
          <h2 id="toko-bantuan" className="font-serif text-xl font-semibold">Butuh dibantu langsung oleh konsultan?</h2>
          <p className="text-sm text-muted">Buku membantu kamu belajar sendiri. Kalau butuh dibantu langsung, kami juga menyediakan jasa konsultan seperti laporan keuangan dan pengurusan NIB. Atau ceritakan masalahmu agar agen kami mengarahkan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/jasa" className={OUTLINE_ACCENT("md")}>Lihat Jasa Konsultan</Link>
          <Link href="/cek-masalah" className={OUTLINE_ACCENT("md")}>Ceritakan Masalahmu</Link>
        </div>
      </section>

      <section aria-labelledby="toko-kurasi" className="rounded-xl border border-brand/40 bg-brand-soft px-4 py-3.5 text-brand-strong">
        <h2 id="toko-kurasi" className="text-sm font-semibold">Buku dikurasi dan diinput oleh Admin, bukan sembarang penjual</h2>
        <p className="mt-1 text-sm leading-relaxed">
          Demi menjaga mutu materi usaha dan mencegah penipuan atau buku bajakan, katalog Toko Konsulara dikelola terpusat oleh <strong>Tim Admin</strong> (toko resmi platform). Pengguna umum tidak dapat bebas mengunggah barang. Konsultan terverifikasi atau penerbit mitra yang menulis buku dapat mengajukan bukunya ke admin untuk diperiksa isi, hak cipta, dan stoknya sebelum tampil di toko.
        </p>
      </section>

      <p className="text-xs text-muted">Judul buku, penulis, dan harga bawaan adalah contoh untuk peragaan. Sampul dibuat otomatis dari judul, bukan foto buku asli; admin dapat mengunggah foto sampul sungguhan. Pembayaran masih simulasi, jadi tidak ada uang dan buku sungguhan yang berpindah.</p>
    </div>
  );
}

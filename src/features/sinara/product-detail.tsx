"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Minus, Plus, ShoppingCart, Truck } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatRupiah } from "@/features/sinara/consultants";
import { FREE_SHIPPING_FROM_IDR, PRODUCT_QTY_MAX, SHIPPING_FLAT_IDR, findProductCategory, type ProductItem } from "@/features/sinara/products";
import { ProductArt } from "@/features/sinara/product-art";
import { CartLink, FOCUS, KindPill, ShopeeLink, addNotice } from "@/features/sinara/shop-front";
import { useCart } from "@/features/sinara/use-cart";
import { cn } from "@/lib/cn";

export function ProductDetail({ product }: { product: ProductItem }) {
  const cart = useCart((id) => (id === product.id ? product : undefined));
  const [qty, setQty] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const inCart = cart.qtyOf(product.id);
  const physical = product.kind === "fisik";
  const stepper = cn("inline-flex size-10 items-center justify-center rounded-md border border-border bg-surface hover:bg-surface-muted disabled:opacity-40", FOCUS);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Jejak halaman" className="text-sm text-muted">
          <Link href="/toko" className="underline-offset-4 hover:underline">Toko</Link> / <span aria-current="page">{product.title}</span>
        </nav>
        <CartLink count={cart.count} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative self-start overflow-hidden rounded-2xl border border-border shadow-sm lg:sticky lg:top-32">
          <ProductArt product={product} className="aspect-[4/3]" />
          {product.photoUrl ? null : <Badge tone="warning" className="absolute left-3 top-3">Contoh</Badge>}
          <KindPill product={product} className="absolute bottom-3 left-3" />
        </div>

        <div className="space-y-5">
          <header className="space-y-3">
            <Badge tone="info">{findProductCategory(product.category)?.name}</Badge>
            <h1 className="font-serif text-3xl font-semibold tracking-tight">{product.title}</h1>
            {product.consultantId && product.consultantName ? (
              <p className="text-sm text-muted">
                Ditulis oleh konsultan terverifikasi:{" "}
                <Link href={`/konsultan/${product.consultantId}`} className="font-semibold text-brand underline-offset-4 hover:underline">
                  {product.consultantName}
                </Link>
              </p>
            ) : null}
            <p className="text-3xl font-bold text-brand">{formatRupiah(product.priceIdr)}</p>
            {product.badge ? <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent-strong">{product.badge}</p> : null}
            <p className="leading-relaxed text-muted">{product.summary}</p>
          </header>

          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Jumlah" className="inline-flex items-center gap-2">
              <button type="button" aria-label="Kurangi jumlah" className={stepper} disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus aria-hidden className="size-4" /></button>
              <span aria-live="polite" className="min-w-8 text-center text-lg font-semibold">{qty}</span>
              <button type="button" aria-label="Tambah jumlah" className={stepper} disabled={qty >= PRODUCT_QTY_MAX} onClick={() => setQty(qty + 1)}><Plus aria-hidden className="size-4" /></button>
            </div>
            <Button size="lg" onClick={() => setNotice(addNotice(product.title, cart.add(product.id, qty)))}>
              <ShoppingCart aria-hidden className="size-4" /> Tambah ke Keranjang
            </Button>
          </div>
          {notice ? <p role="alert" className="rounded-md border border-success/40 bg-success-soft px-3 py-2 text-sm text-success">{notice}</p> : null}
          {inCart > 0 ? <Link href="/toko/keranjang" className={buttonVariants({ variant: "secondary" })}><Check aria-hidden className="size-4" /> {inCart} di keranjang, buka keranjang</Link> : null}
          {product.shopeeUrl ? (
            <div className="space-y-1">
              <ShopeeLink product={product} className="w-full sm:w-auto" />
              <p className="text-xs text-muted">Membuka toko Shopee di tab baru. Pembelian di sana diproses Shopee, bukan oleh Konsulara.</p>
            </div>
          ) : null}

          <Card as="section" aria-labelledby="keunggulan" className="space-y-3">
            <h2 id="keunggulan" className="font-semibold">Keunggulan</h2>
            <ul className="space-y-2 text-sm leading-relaxed">
              {product.highlights.map((item) => <li key={item} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-strong" />{item}</li>)}
            </ul>
          </Card>

          <Card as="section" aria-labelledby="spesifikasi" className="space-y-3">
            <h2 id="spesifikasi" className="font-semibold">Spesifikasi</h2>
            <dl className="divide-y divide-border text-sm">
              {product.specs.map((spec) => (
                <div key={spec.label} className="grid grid-cols-[8rem_1fr] gap-3 py-2"><dt className="text-muted">{spec.label}</dt><dd>{spec.value}</dd></div>
              ))}
            </dl>
          </Card>

          {physical ? (
            <p className="flex gap-2 text-sm text-muted"><Truck aria-hidden className="mt-0.5 size-4 shrink-0" /> Ongkos kirim {formatRupiah(SHIPPING_FLAT_IDR)} per pesanan, gratis bila belanja barang fisik mencapai {formatRupiah(FREE_SHIPPING_FROM_IDR)}.</p>
          ) : null}
        </div>
      </div>

      <Alert tone="warning" title="Buku kurasi admin & status peragaan">Seluruh buku di Toko Konsulara dikurasi dan diinput oleh Admin resmi (bukan sembarang penjual). Judul, penulis, harga, dan sampul bawaan adalah contoh untuk memperagakan alur belanja. Pembayaran masih simulasi, jadi tidak ada buku sungguhan yang dikirim.</Alert>
    </div>
  );
}

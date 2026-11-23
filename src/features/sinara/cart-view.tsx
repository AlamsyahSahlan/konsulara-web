"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { LoginPrompt } from "@/features/platform/require-auth";
import { formatRupiah } from "@/features/sinara/consultants";
import { FREE_SHIPPING_FROM_IDR, PRODUCT_QTY_MAX, validateProductOrder, type ProductCatalog } from "@/features/sinara/products";
import { ProductArt } from "@/features/sinara/product-art";
import { FOCUS, KindPill } from "@/features/sinara/shop-front";
import { useCart } from "@/features/sinara/use-cart";
import { useProducts } from "@/features/sinara/use-products";
import { cn } from "@/lib/cn";
import type { ProductOrderView } from "@/server/platform/product-orders";

const STEP = cn("inline-flex size-9 items-center justify-center rounded-md border border-border bg-surface hover:bg-surface-muted disabled:opacity-40", FOCUS);

function Checkout({ find }: { find: ProductCatalog }) {
  const router = useRouter();
  const { user } = useAuth();
  const cart = useCart(find);
  const [nameInput, setNameInput] = useState<string | null>(null);
  const name = nameInput ?? user?.name ?? "";
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { quote } = cart;
  const items = cart.lines.map((line) => ({ productId: line.id, qty: line.qty }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateProductOrder(items, { contactName: name, phone, address }, find);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ order: ProductOrderView }>("/api/product-orders", { method: "POST", body: { items, contactName: name, phone, address: quote.hasPhysical ? address : "" } });
      cart.clear();
      router.push(`/invoice/${data.order.invoice?.id}`);
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  if (user?.role === "admin") return <Alert tone="info" title="Akun admin tidak dapat berbelanja">Gunakan akun pebisnis untuk memesan.</Alert>;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="beli-nama" className="text-sm font-medium">Nama penerima</label>
        <Input id="beli-nama" value={name} maxLength={60} autoComplete="name" onChange={(event) => setNameInput(event.target.value)} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="beli-telepon" className="text-sm font-medium">Nomor telepon</label>
        <Input id="beli-telepon" type="tel" inputMode="tel" value={phone} maxLength={20} autoComplete="tel" placeholder="Contoh: 0812 3456 7890" onChange={(event) => setPhone(event.target.value)} />
      </div>
      {quote.hasPhysical ? (
        <div className="space-y-1.5">
          <label htmlFor="beli-alamat" className="text-sm font-medium">Alamat pengiriman</label>
          <Textarea id="beli-alamat" rows={3} value={address} maxLength={300} autoComplete="street-address" onChange={(event) => setAddress(event.target.value)} placeholder="Jalan, nomor, kelurahan, kecamatan, kota, dan kode pos." />
          <p className="text-xs text-muted">Jangan menulis data yang tidak diperlukan. Alamat hanya dipakai untuk pesanan ini.</p>
        </div>
      ) : (
        <p className="rounded-md bg-surface-muted p-3 text-sm">Semua barang di keranjang adalah e-book, jadi tidak perlu alamat. Berkas bisa diunduh setelah pembayaran.</p>
      )}
      {error ? <Alert tone="error" title={error} /> : null}
      <Button type="submit" size="lg" loading={busy} className="w-full"><ShoppingBag aria-hidden className="size-4" /> Pesan dan Lanjut Bayar</Button>
      <p className="text-xs text-muted">Pembayaran masih <strong>simulasi</strong>: tidak ada uang sungguhan yang berpindah dan tidak ada barang fisik yang benar-benar dikirim.</p>
    </form>
  );
}

// Keranjang dan pembayaran. Harga dihitung ulang dari katalog di server, bukan dipercaya dari peramban.
export function CartView() {
  const { products, error: loadError, find } = useProducts();
  const cart = useCart(find);
  const { user, loading } = useAuth();
  const { quote } = cart;

  if (!products) return loadError ? <Alert tone="error" title={loadError} /> : <p role="status" className="text-sm text-muted">Memuat keranjang...</p>;
  if (quote.lines.length === 0) {
    return <EmptyState title="Keranjang masih kosong" description="Pilih buku di toko, lalu kembali ke sini untuk membayar." action={<Link href="/toko" className={buttonVariants()}>Lihat Toko</Link>} />;
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section aria-labelledby="isi-keranjang" className="space-y-3">
        <h2 id="isi-keranjang" className="sr-only">Isi keranjang</h2>
        <ul className="space-y-3">
          {quote.lines.map(({ product, qty, totalIdr }) => (
            <li key={product.id}>
              <Card as="article" className="flex gap-4 p-3">
                <Link href={`/toko/${product.id}`} aria-hidden tabIndex={-1} className="relative block w-28 shrink-0 overflow-hidden rounded-lg sm:w-36">
                  <ProductArt product={product} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="space-y-1">
                    <h3 className="font-semibold leading-snug"><Link href={`/toko/${product.id}`} className="underline-offset-4 hover:underline">{product.title}</Link></h3>
                    <KindPill product={product} className="bg-surface-muted shadow-none" />
                  </div>
                  <p className="text-sm text-muted">{formatRupiah(product.priceIdr)} per buah</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                    <div role="group" aria-label={`Jumlah ${product.title}`} className="inline-flex items-center gap-2">
                      <button type="button" aria-label={`Kurangi jumlah ${product.title}`} className={STEP} disabled={qty <= 1} onClick={() => cart.setQty(product.id, qty - 1)}><Minus aria-hidden className="size-4" /></button>
                      <span aria-live="polite" className="min-w-6 text-center font-semibold">{qty}</span>
                      <button type="button" aria-label={`Tambah jumlah ${product.title}`} className={STEP} disabled={qty >= PRODUCT_QTY_MAX} onClick={() => cart.setQty(product.id, qty + 1)}><Plus aria-hidden className="size-4" /></button>
                    </div>
                    <p className="font-bold text-brand">{formatRupiah(totalIdr)}</p>
                    <Button variant="ghost" size="sm" onClick={() => cart.remove(product.id)} aria-label={`Hapus ${product.title} dari keranjang`}><Trash2 aria-hidden className="size-4" /> Hapus</Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <Link href="/toko" className={buttonVariants({ variant: "ghost" })}>Tambah buku lain</Link>
      </section>

      <Card as="section" aria-labelledby="ringkasan" className="space-y-4 lg:sticky lg:top-32">
        <h2 id="ringkasan" className="font-serif text-xl font-semibold">Ringkasan</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatRupiah(quote.subtotalIdr)}</dd></div>
          {quote.hasPhysical ? (
            <div className="flex justify-between"><dt className="inline-flex items-center gap-1.5 text-muted"><Truck aria-hidden className="size-4" /> Ongkos kirim</dt><dd>{quote.shippingIdr === 0 ? "Gratis" : formatRupiah(quote.shippingIdr)}</dd></div>
          ) : null}
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><dt>Total</dt><dd className="text-brand">{formatRupiah(quote.totalIdr)}</dd></div>
        </dl>
        {quote.hasPhysical && quote.shippingIdr > 0 ? <p className="text-xs text-muted">Gratis ongkir bila belanja barang fisik mencapai {formatRupiah(FREE_SHIPPING_FROM_IDR)}.</p> : null}
        {loading ? <p role="status" className="text-sm text-muted">Memeriksa sesi masuk...</p> : user ? <Checkout find={find} /> : <LoginPrompt next="/toko/keranjang" message="Masuk atau daftar dulu untuk membayar. Isi keranjangmu tetap tersimpan." />}
      </Card>
    </div>
  );
}

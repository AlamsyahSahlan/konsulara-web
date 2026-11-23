"use client";

import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductDetail } from "@/features/sinara/product-detail";
import { useProducts } from "@/features/sinara/use-products";

export function ProductPage({ id }: { id: string }) {
  const { products, error, find } = useProducts();
  if (!products) return error ? <Alert tone="error" title={error} /> : <p role="status" className="text-sm text-muted">Memuat produk...</p>;
  const product = find(id);
  if (!product) {
    return <EmptyState title="Produk tidak ditemukan" description="Produk ini mungkin sudah tidak dijual." action={<Link href="/toko" className={buttonVariants()}>Lihat Toko</Link>} />;
  }
  return <ProductDetail product={product} />;
}

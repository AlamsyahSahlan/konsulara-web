"use client";

import { useMemo } from "react";

import { useApi } from "@/features/platform/use-api";
import type { ProductItem } from "@/features/sinara/products";

// Katalog toko dimuat dari server karena admin dapat mengubah produk, foto, dan harganya kapan saja.
export function useProducts() {
  const { data, error, reload } = useApi<{ products: ProductItem[] }>("/api/products");
  const products = data?.products ?? null;
  const find = useMemo(() => {
    const byId = new Map((products ?? []).map((item) => [item.id, item]));
    return (id: string) => byId.get(id);
  }, [products]);
  return { products, error, find, reload };
}

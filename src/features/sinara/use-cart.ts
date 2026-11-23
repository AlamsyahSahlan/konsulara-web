"use client";

import { useSyncExternalStore } from "react";

import { addToCart, cartQuote, clearCart, getCartLines, getServerCartLines, removeFromCart, setCartQty, subscribeCart } from "@/features/sinara/cart";
import type { ProductCatalog } from "@/features/sinara/products";

// Harga dan judul dihitung dari katalog yang dimuat dari server; produk yang sudah tidak dijual tidak ikut terhitung.
export function useCart(find: ProductCatalog) {
  const lines = useSyncExternalStore(subscribeCart, getCartLines, getServerCartLines);
  const quote = cartQuote(lines, find);
  return {
    lines,
    quote,
    count: quote.lines.reduce((sum, line) => sum + line.qty, 0),
    qtyOf: (id: string) => lines.find((line) => line.id === id)?.qty ?? 0,
    add: addToCart,
    setQty: setCartQty,
    remove: removeFromCart,
    clear: clearCart,
  };
}

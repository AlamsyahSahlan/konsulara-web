import type { Metadata } from "next";
import { Suspense } from "react";

import { ShopFront } from "@/features/sinara/shop-front";

export const metadata: Metadata = {
  title: "Toko Konsulara",
  description: "Produk untuk pemilik usaha: template dan kalkulator digital, buku catatan, kemasan, label, dan paket hemat. Versi demo dengan harga contoh.",
};

export default function TokoPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat toko...</p>}>
      <ShopFront />
    </Suspense>
  );
}

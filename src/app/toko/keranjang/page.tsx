import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { CartView } from "@/features/sinara/cart-view";

export const metadata: Metadata = { title: "Keranjang", robots: { index: false } };

export default function KeranjangPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Keranjang" description="Periksa produk yang kamu pilih, isi data pengiriman, lalu bayar dalam satu tagihan." />
      <CartView />
    </div>
  );
}

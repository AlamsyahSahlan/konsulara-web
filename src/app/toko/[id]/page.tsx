import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductPage } from "@/features/sinara/product-page";

export const metadata: Metadata = { title: "Produk Toko", description: "Detail produk Toko Konsulara: foto, harga, keunggulan, dan spesifikasi." };

type Params = Promise<{ id: string }>;

async function ProductContent({ params }: { params: Params }) {
  const { id } = await params;
  return <ProductPage id={id} />;
}

export default function TokoProdukPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat produk...</p>}>
      <ProductContent params={params} />
    </Suspense>
  );
}

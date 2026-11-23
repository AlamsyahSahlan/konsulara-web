import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { RequireAuth } from "@/features/platform/require-auth";
import { MyBookings } from "@/features/sinara/my-bookings";
import { MyOrders } from "@/features/sinara/order-lists";
import { MyProductOrders } from "@/features/sinara/product-order-lists";

export const metadata: Metadata = { title: "Janji Saya", robots: { index: false } };

export default function JanjiPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Janji Saya" description="Pantau permintaan sesi, pesanan jasa, dan pesanan produk, bayar invoice, unduh berkas digital, buka ruang chat, dan beri ulasan." />
      <RequireAuth next="/janji" roles={["pebisnis", "konsultan"]}>
        <section aria-labelledby="sesi" className="space-y-4">
          <h2 id="sesi" className="font-serif text-2xl font-semibold">Sesi konsultasi</h2>
          <MyBookings />
        </section>
        <section aria-labelledby="pesanan" className="mt-8 space-y-4">
          <h2 id="pesanan" className="font-serif text-2xl font-semibold">Pesanan jasa</h2>
          <MyOrders />
        </section>
        <section aria-labelledby="produk" className="mt-8 space-y-4">
          <h2 id="produk" className="font-serif text-2xl font-semibold">Pesanan produk</h2>
          <MyProductOrders />
        </section>
      </RequireAuth>
    </div>
  );
}

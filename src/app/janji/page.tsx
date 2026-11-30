import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { RequireAuth } from "@/features/platform/require-auth";
import { MyBookings } from "@/features/sinara/my-bookings";
import { MyOrders } from "@/features/sinara/order-lists";

export const metadata: Metadata = { title: "Janji Saya", robots: { index: false } };

export default function JanjiPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Janji Saya" description="Pantau permintaan sesi dan pesanan jasa, bayar invoice, buka ruang chat, dan beri ulasan." />
      <RequireAuth next="/janji" roles={["pebisnis", "konsultan"]}>
        <section aria-labelledby="sesi" className="space-y-4">
          <h2 id="sesi" className="font-serif text-2xl font-semibold">Sesi konsultasi</h2>
          <MyBookings />
        </section>
        <section aria-labelledby="pesanan" className="mt-8 space-y-4">
          <h2 id="pesanan" className="font-serif text-2xl font-semibold">Pesanan jasa</h2>
          <MyOrders />
        </section>
      </RequireAuth>
    </div>
  );
}

import type { Metadata } from "next";

import { SubscriptionPage } from "@/features/sinara/subscription-page";

export const metadata: Metadata = {
  title: "Langganan Chat Konsultan",
  description: "Konsulara Plus: chat konsultan bisnis tanpa batas setiap hari kerja, prioritas jadwal, dan diskon Konsulara Toko. Versi demo dengan harga contoh.",
};

export default function LanggananPage() {
  return <SubscriptionPage />;
}

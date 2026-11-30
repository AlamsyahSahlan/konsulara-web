import type { Metadata } from "next";

import { SubscriptionPage } from "@/features/sinara/subscription-page";

export const metadata: Metadata = {
  title: "Keanggotaan Konsulara Plus",
  description: "Konsulara Plus: keanggotaan 30 hari tanpa perpanjangan otomatis. Sesi konsultasi tetap 60 menit harga penuh dan dipesan terpisah.",
};

export default function LanggananPage() {
  return <SubscriptionPage />;
}

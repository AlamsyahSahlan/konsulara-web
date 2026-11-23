import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { NotificationList } from "@/features/platform/notification-list";
import { RequireAuth } from "@/features/platform/require-auth";

export const metadata: Metadata = { title: "Notifikasi", robots: { index: false } };

export default function NotifikasiPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Notifikasi" description="Kabar terbaru tentang janji, pembayaran, dan pesan." />
      <RequireAuth next="/notifikasi"><NotificationList /></RequireAuth>
    </div>
  );
}

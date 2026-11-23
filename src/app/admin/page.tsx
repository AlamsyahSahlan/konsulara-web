import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { AdminDashboard } from "@/features/admin/admin-dashboard";
import { RequireAuth } from "@/features/platform/require-auth";

export const metadata: Metadata = { title: "Dashboard Admin", robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard Admin" description="Kelola konsultan, konten, akun, dan transaksi. Utamakan arsip agar riwayat layanan tetap aman." />
      <RequireAuth roles={["admin"]} next="/admin"><AdminDashboard /></RequireAuth>
    </div>
  );
}

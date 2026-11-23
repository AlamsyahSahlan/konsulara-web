import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { AccountPage } from "@/features/platform/account-page";
import { RequireAuth } from "@/features/platform/require-auth";

export const metadata: Metadata = { title: "Akun Saya", robots: { index: false } };

export default function AkunPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Akun Saya" description="Kelola profil, kata sandi, dan keamanan akunmu." />
      <RequireAuth next="/akun"><AccountPage /></RequireAuth>
    </div>
  );
}

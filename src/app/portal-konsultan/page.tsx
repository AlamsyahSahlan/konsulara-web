import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { ConsultantPortal } from "@/features/sinara/consultant-portal";

export const metadata: Metadata = { title: "Portal Konsultan", robots: { index: false } };

export default function PortalKonsultanPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Portal Konsultan" description="Daftar sebagai konsultan, tunggu verifikasi admin, lalu terima sesi dari pebisnis dan promosikan jasamu. Sisi konsultan pada Konsulara, seperti portal dokter pada layanan kesehatan online." />
      <ConsultantPortal />
    </div>
  );
}

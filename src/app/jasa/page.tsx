import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { ServiceCatalog } from "@/features/sinara/service-catalog";

export const metadata: Metadata = {
  title: "Jasa Konsultan",
  description: "Jasa konsultan bisnis: pembukuan, perizinan, pemasaran, operasional, dan lainnya. Pilih penyedia serta ruang lingkup yang sesuai.",
};

export default function JasaPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Jasa Konsultan" description="Butuh hasil kerja, bukan hanya saran? Pesan jasa siap pakai dari konsultan, dengan ruang lingkup dan waktu pengerjaan yang jelas." />
      <ServiceCatalog />
      <p className="text-xs text-muted">Jasa bertanda Contoh ditangani operator Konsulara. Jasa konsultan sungguhan ditangani penyedianya. Pembayaran masih simulasi.</p>
    </div>
  );
}

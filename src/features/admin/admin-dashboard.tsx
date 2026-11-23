"use client";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { ArticlesPanel } from "@/features/admin/articles-panel";
import { AuditPanel, OutboxPanel, OverviewPanel, ReportsPanel, UsersPanel } from "@/features/admin/admin-panels";
import { ConsultantsPanel } from "@/features/admin/consultants-panel";
import { PayoutsPanel } from "@/features/admin/payouts-panel";
import { ServicesPanel } from "@/features/admin/services-panel";
import { TransactionsPanel } from "@/features/admin/transactions-panel";
import { ProductsAdminPanel } from "@/features/admin/products-panel";
import { ProductOrdersPanel } from "@/features/sinara/product-order-lists";

export function AdminDashboard() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Link href="/portal-konsultan" className={buttonVariants({ variant: "secondary", size: "sm" })}>Mode operator (profil contoh)</Link>
      </div>
      <Tabs
        label="Bagian dashboard admin"
        items={[
          { id: "ringkasan", label: "Ringkasan", content: <OverviewPanel /> },
          { id: "konsultan", label: "Kelola konsultan", content: <ConsultantsPanel /> },
          { id: "jasa", label: "Jasa konsultan", content: <ServicesPanel /> },
          { id: "transaksi", label: "Sesi dan jasa", content: <TransactionsPanel /> },
          { id: "pencairan", label: "Pencairan dana", content: <PayoutsPanel /> },
          { id: "produk", label: "Produk toko", content: <ProductsAdminPanel /> },
          { id: "pesanan-produk", label: "Pesanan toko", content: <ProductOrdersPanel /> },
          { id: "laporan", label: "Laporan", content: <ReportsPanel /> },
          { id: "artikel", label: "Artikel", content: <ArticlesPanel /> },
          { id: "pengguna", label: "Pengguna", content: <UsersPanel /> },
          { id: "antrean", label: "Antrean pesan", content: <OutboxPanel /> },
          { id: "audit", label: "Catatan audit", content: <AuditPanel /> },
        ]}
      />
    </div>
  );
}

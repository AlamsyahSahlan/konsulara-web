import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan",
};

export default function NotFound() {
  return (
    <section className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <p className="text-sm font-semibold text-brand-strong">404</p>
      <h1 className="text-3xl font-bold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="text-muted">
        Alamat yang Anda buka tidak tersedia. Periksa kembali URL atau kembali ke beranda.
      </p>
      <div className="flex justify-center">
        <Link href="/" className={buttonVariants()}>
          Kembali ke beranda
        </Link>
      </div>
    </section>
  );
}

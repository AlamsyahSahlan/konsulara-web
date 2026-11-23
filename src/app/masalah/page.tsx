import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { ProblemIndex } from "@/features/sinara/problem-index";
import { PROBLEMS } from "@/features/sinara/problems";

export const metadata: Metadata = {
  title: "Masalah Bisnis A-Z",
  description: `Daftar ${PROBLEMS.length} masalah bisnis umum UMKM beserta ciri-ciri, penyebab, langkah awal, dan kapan perlu konsultan.`,
};

export default function MasalahPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Masalah Bisnis A-Z"
        description="Kenali ciri-ciri, kemungkinan penyebab, dan langkah awal dari masalah bisnis yang paling sering dialami pemilik usaha."
        actions={<Link href="/cek-masalah" className={buttonVariants({ variant: "secondary" })}>Tidak menemukan? Cek Masalah</Link>}
      />
      <ProblemIndex />
    </div>
  );
}

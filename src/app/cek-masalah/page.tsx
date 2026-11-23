import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { ProblemChecker } from "@/features/sinara/problem-checker";

export const metadata: Metadata = { title: "Cek Masalah Bisnis" };

type Search = Promise<{ q?: string | string[] }>;

async function Checker({ searchParams }: { searchParams: Search }) {
  const { q } = await searchParams;
  const initialText = (Array.isArray(q) ? q[0] : q) ?? "";
  return <ProblemChecker initialText={initialText} />;
}

export default function CekMasalahPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Cek Masalah Bisnis"
        description="Ceritakan kondisi usahamu. Agen Diagnosa akan mengenali bidang masalahnya dan Agen Pengarah menyarankan konsultan yang cocok."
      />
      <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat formulir...</p>}>
        <Checker searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

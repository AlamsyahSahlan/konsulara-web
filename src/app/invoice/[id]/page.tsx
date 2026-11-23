import type { Metadata } from "next";
import { Suspense } from "react";

import { InvoicePage } from "@/features/platform/invoice-page";
import { RequireAuth } from "@/features/platform/require-auth";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RequireAuth next={`/invoice/${id}`}><InvoicePage id={id} /></RequireAuth>;
}

export default function InvoiceRoute({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat invoice...</p>}>
      <Content params={params} />
    </Suspense>
  );
}

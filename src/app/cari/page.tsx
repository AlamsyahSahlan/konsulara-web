import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { searchSite } from "@/features/sinara/site-search";
import { listPublicConsultants } from "@/server/platform/consultants";
import { ensurePlatformReady, flushPlatformWrites } from "@/server/platform/db";
import { listServices } from "@/server/platform/services";

export const metadata: Metadata = { title: "Hasil Pencarian", robots: { index: false } };

type Search = Promise<{ q?: string | string[] }>;

async function Results({ searchParams }: { searchParams: Search }) {
  const { q } = await searchParams;
  await ensurePlatformReady();
  const query = (Array.isArray(q) ? q[0] : q)?.slice(0, 80) ?? "";
  const hits = searchSite(query, 40, listPublicConsultants(), listServices());
  await flushPlatformWrites();

  if (!query.trim()) {
    return <EmptyState title="Ketik kata kunci di kotak cari" description="Cari masalah bisnis, artikel, alat, konsultan, jasa, atau pertanyaan komunitas." />;
  }
  return (
    <div className="space-y-5">
      <p role="status" className="text-sm text-muted">{hits.length} hasil untuk &quot;{query}&quot;.</p>
      {hits.length === 0 ? (
        <EmptyState
          title="Tidak ada hasil yang cocok"
          description="Coba kata kunci lain, atau ceritakan masalahmu langsung agar agen mengenali bidangnya."
          action={<Link href={`/cek-masalah?q=${encodeURIComponent(query)}`} className={buttonVariants()}>Cek Masalah</Link>}
        />
      ) : (
        <ul className="space-y-3">
          {hits.map((hit) => (
            <li key={`${hit.kind}-${hit.href}`}>
              <Link href={hit.href} className="block rounded-lg border border-border bg-surface p-4 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <Badge tone="info">{hit.kind}</Badge>
                <span className="mt-2 block font-bold leading-snug">{hit.title}</span>
                <span className="mt-1 line-clamp-2 block text-sm text-muted">{hit.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function CariPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-6">
      <PageHeader title="Hasil Pencarian" description="Pencarian di masalah bisnis, artikel, alat, konsultan, jasa, dan komunitas." />
      <Suspense fallback={<p role="status" className="text-sm text-muted">Mencari...</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

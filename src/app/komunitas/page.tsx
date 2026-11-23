import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { findCategory, type CategoryId } from "@/features/sinara/categories";
import { CommunityBoard } from "@/features/sinara/community-board";

export const metadata: Metadata = {
  title: "Komunitas Tanya-Jawab Bisnis",
  description: "Tanyakan masalah usaha dan baca jawaban konsultan terverifikasi. Pertanyaan bertanda Contoh adalah data demo.",
};

type Search = Promise<{ bidang?: string | string[] }>;

async function Board({ searchParams }: { searchParams: Search }) {
  const { bidang } = await searchParams;
  const value = Array.isArray(bidang) ? bidang[0] : bidang;
  const initial: CategoryId | "all" = value && findCategory(value) ? (value as CategoryId) : "all";
  return <CommunityBoard key={initial} initialCategory={initial} />;
}

export default function KomunitasPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-8">
      <PageHeader title="Komunitas Tanya-Jawab" description="Tempat pemilik usaha bertanya dan konsultan menjawab. Baca dulu, mungkin pertanyaanmu sudah pernah dijawab." />
      <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat komunitas...</p>}>
        <Board searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { Suspense } from "react";

import { CATEGORIES, findCategory, type CategoryId } from "@/features/sinara/categories";
import { ConsultantDirectory } from "@/features/sinara/consultant-directory";
import { PROBLEMS } from "@/features/sinara/problems";

export const metadata: Metadata = {
  title: "Cari Konsultan Bisnis",
  description: "Temukan konsultan bisnis berdasarkan bidang, kota, dan tarif, lalu pesan jadwal sesi konsultasi.",
};

type Search = Promise<{ bidang?: string | string[] }>;

async function Directory({ searchParams }: { searchParams: Search }) {
  const { bidang } = await searchParams;
  const value = Array.isArray(bidang) ? bidang[0] : bidang;
  const initialCategory: CategoryId | "all" = value && findCategory(value) ? (value as CategoryId) : "all";
  return <ConsultantDirectory key={initialCategory} initialCategory={initialCategory} />;
}

// Padanan "layanan populer" per bidang: masalah yang paling sering ditanyakan, langsung ke halaman penjelasannya.
function PopularTopics() {
  return (
    <section aria-labelledby="topik-populer" className="bg-brand-soft/60">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-14 sm:px-6 lg:px-10">
        <div>
          <h2 id="topik-populer" className="font-serif text-2xl font-bold sm:text-3xl">Masalah populer di tiap bidang</h2>
          <p className="mt-1 text-sm text-muted">Pahami dulu masalahnya, lalu pilih konsultan yang tepat.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((category) => {
            const topics = PROBLEMS.filter((problem) => problem.category === category.id).slice(0, 4);
            const Icon = category.icon;
            return (
              <div key={category.id} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                <div className="flex items-center gap-3 border-b border-border bg-[#0b2342] px-5 py-3.5 text-white">
                  <span aria-hidden className="flex size-9 items-center justify-center rounded-lg bg-accent/20 text-[#e9c36e]"><Icon className="size-5" /></span>
                  <h3 className="font-serif text-base font-bold">{category.name}</h3>
                </div>
                <ul className="divide-y divide-border">
                  {topics.map((problem) => (
                    <li key={problem.slug}>
                      <Link href={`/masalah/${problem.slug}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm font-medium text-brand hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-none">
                        {problem.title}
                        <ArrowRight aria-hidden className="size-4 shrink-0 text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <Link href="/masalah" className="flex min-h-40 flex-col items-start justify-center gap-2 rounded-2xl border-2 border-dashed border-border-strong bg-surface/60 p-6 hover:border-brand hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <span className="font-serif text-lg font-bold">Lihat semua Masalah Bisnis A–Z</span>
            <span className="inline-flex items-center gap-1 text-sm font-bold text-brand">Buka daftar lengkap <ArrowRight aria-hidden className="size-4" /></span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0b2342] p-6 text-white sm:p-8">
          <div className="flex items-center gap-4">
            <span aria-hidden className="hidden size-12 items-center justify-center rounded-full bg-accent text-accent-foreground sm:flex"><MessageCircle className="size-6" /></span>
            <div>
              <p className="font-serif text-xl font-bold">Ingin bertanya dulu sebelum memesan sesi?</p>
              <p className="text-sm text-white/80">Chat dengan agen kami, lalu lanjutkan ke konsultan manusia bila perlu.</p>
            </div>
          </div>
          <Link href="/chat" className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-bold text-accent-foreground hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Chat Konsultan</Link>
        </div>
      </div>
    </section>
  );
}

export default function KonsultanPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <Suspense fallback={<p role="status" className="mx-auto max-w-7xl px-4 py-10 text-sm text-muted sm:px-6">Memuat daftar konsultan...</p>}>
        <Directory searchParams={searchParams} />
      </Suspense>
      <PopularTopics />
    </>
  );
}

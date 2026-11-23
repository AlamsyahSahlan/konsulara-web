import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Clock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ARTICLES, formatPublished } from "@/features/sinara/articles";
import { CATEGORIES, findCategory } from "@/features/sinara/categories";
import { RemoteArticleList } from "@/features/sinara/remote-articles";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Artikel Bisnis" };

type Search = Promise<{ bidang?: string | string[] }>;

async function ArticleList({ searchParams }: { searchParams: Search }) {
  const { bidang } = await searchParams;
  const value = Array.isArray(bidang) ? bidang[0] : bidang;
  const active = value ? findCategory(value) : undefined;
  const list = active ? ARTICLES.filter((article) => article.category === active.id) : ARTICLES;

  return (
    <>
      <ul aria-label="Filter bidang" className="flex flex-wrap gap-2">
        {[{ id: "", name: "Semua" }, ...CATEGORIES].map((item) => {
          const selected = (active?.id ?? "") === item.id;
          return (
            <li key={item.id || "semua"}>
              <Link
                href={item.id ? `/artikel?bidang=${item.id}` : "/artikel"}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  selected ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-surface hover:bg-surface-muted",
                )}
              >
                {item.name}
              </Link>
            </li>
          );
        })}
      </ul>
      {list.length === 0 ? (
        <p className="text-sm text-muted">Belum ada artikel di bidang ini.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((article) => (
            <li key={article.slug} className="flex">
              <Card as="article" className="flex w-full flex-col gap-3">
                <Badge tone="info" className="self-start">{findCategory(article.category)?.name}</Badge>
                <h2 className="font-serif text-lg font-semibold leading-snug">
                  <Link href={`/artikel/${article.slug}`} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{article.title}</Link>
                </h2>
                <p className="text-sm leading-relaxed text-muted">{article.excerpt}</p>
                <p className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs text-muted"><Clock aria-hidden className="size-3.5" /> {article.readMinutes} menit baca · {formatPublished(article.published)}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {active ? null : <RemoteArticleList />}
    </>
  );
}

export default function ArtikelPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-8">
      <PageHeader title="Artikel Bisnis" description="Bacaan singkat untuk pemilik usaha: keuangan, pemasaran, operasional, legalitas, dan lainnya. Tanpa perlu mendaftar." />
      <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat artikel...</p>}>
        <ArticleList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

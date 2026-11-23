"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { api, ApiError } from "@/features/platform/api-client";
import { formatPublished } from "@/features/sinara/articles";
import type { ArticleDto } from "@/server/platform/articles";

// Artikel tambahan yang ditulis admin dimuat dari server; artikel bawaan tetap dirender statis.
export function RemoteArticleList() {
  const [articles, setArticles] = useState<ArticleDto[]>([]);

  useEffect(() => {
    let active = true;
    api<{ articles: ArticleDto[] }>("/api/articles").then((data) => { if (active) setArticles(data.articles); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  if (articles.length === 0) return null;
  return (
    <section aria-labelledby="dari-tim" className="space-y-3">
      <h2 id="dari-tim" className="font-serif text-xl font-semibold">Terbaru dari tim Konsulara</h2>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {articles.map((article) => (
          <li key={article.id} className="flex">
            <Card as="article" className="flex w-full flex-col gap-3">
              <Badge tone="info" className="self-start">{article.category}</Badge>
              <h3 className="font-serif text-lg font-semibold leading-snug"><Link href={`/artikel/${article.slug}`} className="underline-offset-4 hover:underline">{article.title}</Link></h3>
              <p className="text-sm leading-relaxed text-muted">{article.excerpt}</p>
              {article.publishedAt ? <p className="mt-auto pt-2 text-xs text-muted">{formatPublished(article.publishedAt.slice(0, 10))}</p> : null}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RemoteArticle({ slug }: { slug: string }) {
  const [article, setArticle] = useState<ArticleDto | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ article: ArticleDto }>(`/api/articles/${slug}`)
      .then((data) => { if (active) setArticle(data.article); })
      .catch((failure) => { if (active) setMissing(failure instanceof ApiError ? failure.status === 404 : true); });
    return () => { active = false; };
  }, [slug]);

  if (missing) return <EmptyState title="Artikel tidak ditemukan" description="Artikel ini belum terbit atau sudah dihapus." action={<Link href="/artikel" className={buttonVariants()}>Ke daftar artikel</Link>} />;
  if (!article) return <p role="status" className="text-sm text-muted">Memuat artikel...</p>;
  return (
    <article className="min-w-0 max-w-2xl space-y-6">
      <nav aria-label="Jejak halaman" className="text-sm text-muted"><Link href="/artikel" className="underline-offset-4 hover:underline">Artikel</Link> / <span aria-current="page">{article.category}</span></nav>
      <header className="space-y-3">
        <Badge tone="info">{article.category}</Badge>
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{article.title}</h1>
        <p className="text-lg leading-relaxed text-muted">{article.excerpt}</p>
      </header>
      {article.sections.map((section, index) => (
        <section key={`${section.heading}-${index}`} className="space-y-3">
          {section.heading ? <h2 className="font-serif text-xl font-semibold">{section.heading}</h2> : null}
          {section.paragraphs.map((paragraph) => <p key={paragraph} className="leading-relaxed">{paragraph}</p>)}
          {section.bullets ? <ul className="list-inside list-disc space-y-1.5 leading-relaxed">{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}
        </section>
      ))}
      <p className="border-t border-border pt-4 text-xs text-muted">Artikel ini bersifat edukasi umum dan bukan nasihat hukum, pajak, atau keuangan yang disesuaikan dengan kondisi usahamu.</p>
    </article>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Clock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ARTICLES, articlesByCategory, findArticle, formatPublished } from "@/features/sinara/articles";
import { RemoteArticle } from "@/features/sinara/remote-articles";
import { findCategory } from "@/features/sinara/categories";
import { ConsultantCard } from "@/features/sinara/consultant-card";
import { recommendConsultants } from "@/features/sinara/diagnosis";
import { JsonLd } from "@/components/json-ld";
import { SITE_NAME, absoluteUrl } from "@/lib/site";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) return { title: "Artikel", robots: { index: false } };
  return {
    title: article.title,
    description: article.excerpt,
    alternates: { canonical: `/artikel/${article.slug}` },
    openGraph: { type: "article", title: article.title, description: article.excerpt, url: `/artikel/${article.slug}`, publishedTime: article.published },
  };
}

async function ArticleContent({ params }: { params: Params }) {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) return <RemoteArticle slug={slug} />;
  const category = findCategory(article.category);
  const consultants = recommendConsultants(article.category, [], 2);
  const related = articlesByCategory(article.category, article.slug).slice(0, 2);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.excerpt,
        datePublished: article.published, inLanguage: "id", mainEntityOfPage: absoluteUrl(`/artikel/${article.slug}`),
        author: { "@type": "Organization", name: `Tim Editorial ${SITE_NAME}` }, publisher: { "@type": "Organization", name: SITE_NAME },
      }} />
      <article className="min-w-0 max-w-2xl space-y-6">
        <nav aria-label="Jejak halaman" className="text-sm text-muted">
          <Link href="/artikel" className="underline-offset-4 hover:underline">Artikel</Link> / <span aria-current="page">{category?.name}</span>
        </nav>
        <header className="space-y-3">
          <Badge tone="info">{category?.name}</Badge>
          <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{article.title}</h1>
          <p className="inline-flex items-center gap-1.5 text-sm text-muted"><Clock aria-hidden className="size-4" /> {article.readMinutes} menit baca · {formatPublished(article.published)} · Tim Editorial Konsulara (contoh)</p>
          <p className="text-lg leading-relaxed text-muted">{article.excerpt}</p>
        </header>
        {article.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="font-serif text-xl font-semibold">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph} className="leading-relaxed">{paragraph}</p>)}
            {section.bullets ? (
              <ul className="list-inside list-disc space-y-1.5 leading-relaxed">
                {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            ) : null}
          </section>
        ))}
        <p className="border-t border-border pt-4 text-xs text-muted">Artikel ini bersifat edukasi umum dan bukan nasihat hukum, pajak, atau keuangan yang disesuaikan dengan kondisi usahamu.</p>
      </article>

      <aside aria-label="Tindak lanjut" className="space-y-5">
        <Card className="space-y-3 bg-brand-soft">
          <h2 className="font-semibold">Punya masalah serupa?</h2>
          <p className="text-sm">Ceritakan kondisi usahamu dan dapatkan arahan awal ke bidang yang tepat.</p>
          <Link href={`/cek-masalah`} className={buttonVariants({ className: "w-full" })}>Cek Masalah</Link>
        </Card>
        {consultants.length > 0 ? (
          <div className="space-y-3">
            <h2 className="font-semibold">Konsultan {category?.name}</h2>
            {consultants.map((consultant) => <ConsultantCard key={consultant.id} consultant={consultant} category={article.category} />)}
          </div>
        ) : null}
        {related.length > 0 ? (
          <div className="space-y-2">
            <h2 className="font-semibold">Baca juga</h2>
            <ul className="space-y-2 text-sm">
              {related.map((item) => <li key={item.slug}><Link href={`/artikel/${item.slug}`} className="underline underline-offset-4">{item.title}</Link></li>)}
            </ul>
          </div>
        ) : null}
      </aside>
    </div>
  );
}

export default function ArtikelDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat artikel...</p>}>
      <ArticleContent params={params} />
    </Suspense>
  );
}

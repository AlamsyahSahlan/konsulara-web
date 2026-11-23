import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, Check, Lightbulb } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { articlesByCategory } from "@/features/sinara/articles";
import { findCategory } from "@/features/sinara/categories";
import { PublicConsultantList } from "@/features/sinara/public-consultants";
import { PROBLEMS, findProblem, relatedProblems } from "@/features/sinara/problems";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return PROBLEMS.map((problem) => ({ slug: problem.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const problem = findProblem(slug);
  if (!problem) return { title: "Masalah tidak ditemukan" };
  return { title: `${problem.title}: ciri, penyebab, dan langkah awal`, description: problem.summary };
}

async function ProblemContent({ params }: { params: Params }) {
  const { slug } = await params;
  const problem = findProblem(slug);
  if (!problem) notFound();
  const category = findCategory(problem.category);
  const articles = articlesByCategory(problem.category).slice(0, 3);
  const related = relatedProblems(problem);

  return (
    <div className="space-y-10">
      <nav aria-label="Jejak halaman" className="text-sm text-muted">
        <Link href="/masalah" className="underline-offset-4 hover:underline">Masalah A-Z</Link> / <span aria-current="page">{problem.title}</span>
      </nav>

      <header className="max-w-3xl space-y-3">
        <div className="flex flex-wrap gap-2">
          <Badge tone="info">{category?.name}</Badge>
          {problem.alsoCategories?.map((id) => <Badge key={id}>{findCategory(id)?.name}</Badge>)}
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{problem.title}</h1>
        <p className="text-lg leading-relaxed text-muted">{problem.summary}</p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={`/cek-masalah?q=${encodeURIComponent(problem.title)}`} className={buttonVariants()}>Cek kondisi usahamu</Link>
          <Link href={`/chat?q=${encodeURIComponent(problem.title)}`} className={buttonVariants({ variant: "secondary" })}>Tanya Agen Chat</Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card as="section" aria-labelledby="ciri" className="space-y-3">
          <h2 id="ciri" className="font-serif text-xl font-semibold">Ciri-ciri</h2>
          <ul className="space-y-2 text-sm leading-relaxed">
            {problem.signs.map((item) => <li key={item} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-strong" />{item}</li>)}
          </ul>
        </Card>
        <Card as="section" aria-labelledby="penyebab" className="space-y-3">
          <h2 id="penyebab" className="font-serif text-xl font-semibold">Kemungkinan penyebab</h2>
          <ul className="space-y-2 text-sm leading-relaxed">
            {problem.causes.map((item) => <li key={item} className="flex gap-2"><Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />{item}</li>)}
          </ul>
        </Card>
      </div>

      <Card as="section" aria-labelledby="langkah" className="space-y-3">
        <h2 id="langkah" className="font-serif text-xl font-semibold">Langkah awal yang bisa dicoba</h2>
        <ol className="list-inside list-decimal space-y-2 text-sm leading-relaxed">
          {problem.steps.map((item) => <li key={item}>{item}</li>)}
        </ol>
      </Card>

      <Alert tone="warning" title="Kapan sebaiknya menemui konsultan">
        <ul className="mt-1 list-inside list-disc space-y-1">
          {problem.whenToSeeConsultant.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </Alert>

      <section aria-labelledby="konsultan-terkait" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="konsultan-terkait" className="font-serif text-xl font-semibold">Konsultan yang menangani {category?.name}</h2>
          <Link href={`/konsultan?bidang=${problem.category}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Lihat semua</Link>
        </div>
        <PublicConsultantList category={problem.category} others={problem.alsoCategories} />
        <p className="inline-flex items-center gap-1.5 text-xs text-muted"><AlertTriangle aria-hidden className="size-3.5" /> Profil bertanda &quot;Profil contoh&quot; adalah data demo.</p>
      </section>

      {articles.length > 0 ? (
        <section aria-labelledby="artikel-terkait" className="space-y-3">
          <h2 id="artikel-terkait" className="font-serif text-xl font-semibold">Bacaan terkait</h2>
          <ul className="grid gap-3 md:grid-cols-3">
            {articles.map((article) => (
              <li key={article.slug} className="flex">
                <Link href={`/artikel/${article.slug}`} className="flex w-full flex-col gap-1 rounded-xl border border-border bg-surface p-4 hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  <span className="font-semibold leading-snug">{article.title}</span>
                  <span className="text-sm text-muted">{article.readMinutes} menit baca</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section aria-labelledby="masalah-terkait" className="space-y-3">
          <h2 id="masalah-terkait" className="font-serif text-xl font-semibold">Masalah terkait</h2>
          <ul className="flex flex-wrap gap-2">
            {related.map((item) => (
              <li key={item.slug}><Link href={`/masalah/${item.slug}`} className="inline-flex min-h-9 items-center rounded-full border border-border-strong bg-surface px-3 py-1.5 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{item.title}</Link></li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="border-t border-border pt-4 text-xs text-muted">Informasi ini bersifat edukasi umum dan bukan nasihat hukum, pajak, atau keuangan yang disesuaikan dengan kondisi usahamu.</p>
    </div>
  );
}

export default function MasalahDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat halaman masalah...</p>}>
      <ProblemContent params={params} />
    </Suspense>
  );
}

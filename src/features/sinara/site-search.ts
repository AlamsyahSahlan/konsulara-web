import { ARTICLES } from "@/features/sinara/articles";
import { SEED_QUESTIONS } from "@/features/sinara/community";
import { CONSULTANTS, type Consultant } from "@/features/sinara/consultants";
import { PROBLEMS } from "@/features/sinara/problems";
import { SERVICES, type ServiceItem } from "@/features/sinara/services";

export type SearchHit = { kind: "Masalah A-Z" | "Artikel" | "Konsultan" | "Jasa" | "Komunitas"; title: string; text: string; href: string };

function haystack(...parts: (string | readonly string[])[]): string {
  return parts.flat().join(" ").toLowerCase();
}

const INDEX: { hit: SearchHit; text: string }[] = [
  ...PROBLEMS.map((item) => ({ hit: { kind: "Masalah A-Z" as const, title: item.title, text: item.summary, href: `/masalah/${item.slug}` }, text: haystack(item.title, item.summary, item.keywords) })),
  ...ARTICLES.map((item) => ({ hit: { kind: "Artikel" as const, title: item.title, text: item.excerpt, href: `/artikel/${item.slug}` }, text: haystack(item.title, item.excerpt) })),
  ...SEED_QUESTIONS.map((item) => ({ hit: { kind: "Komunitas" as const, title: item.title, text: item.body, href: `/komunitas/${item.id}` }, text: haystack(item.title, item.body) })),
];

// Pencarian sederhana di seluruh isi situs: setiap kata harus ada di judul, ringkasan, atau kata kunci.
export function searchSite(query: string, limit = 40, consultants: readonly Consultant[] = CONSULTANTS, services: readonly ServiceItem[] = SERVICES): SearchHit[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (words.length === 0) return [];
  const index = [
    ...INDEX,
    ...consultants.map((item) => ({ hit: { kind: "Konsultan" as const, title: item.name, text: `${item.title} · ${item.city}`, href: `/konsultan/${item.id}` }, text: haystack(item.name, item.title, item.city, item.expertise, item.bio) })),
    ...services.map((item) => ({ hit: { kind: "Jasa" as const, title: item.title, text: item.summary, href: `/jasa/${item.id}` }, text: haystack(item.title, item.summary) })),
  ];
  const scored = index.flatMap(({ hit, text }) => {
    if (!words.every((word) => text.includes(word))) return [];
    const title = hit.title.toLowerCase();
    return [{ hit, score: words.filter((word) => title.includes(word)).length }];
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((item) => item.hit);
}

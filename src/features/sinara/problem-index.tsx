"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { CATEGORIES, findCategory, type CategoryId } from "@/features/sinara/categories";
import { ALPHABET, PROBLEMS, availableLetters, groupByLetter, searchProblems } from "@/features/sinara/problems";
import { cn } from "@/lib/cn";

export function ProblemIndex() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");

  const scoped = PROBLEMS.filter((problem) => category === "all" || problem.category === category || problem.alsoCategories?.includes(category));
  const results = searchProblems(scoped, query);
  const groups = groupByLetter(results);
  const letters = availableLetters(results);

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
        <div className="relative">
          <label htmlFor="cari-masalah" className="sr-only">Cari masalah bisnis</label>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input id="cari-masalah" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari masalah, misalnya omzet turun, stok, izin, karyawan" className="pl-9" />
        </div>
        <ul aria-label="Filter bidang" className="flex flex-wrap gap-2">
          {[{ id: "all" as const, name: "Semua bidang" }, ...CATEGORIES].map((item) => {
            const active = category === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    "min-h-9 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                    active ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-surface hover:bg-surface-muted",
                  )}
                >
                  {item.name}
                </button>
              </li>
            );
          })}
        </ul>
        <nav aria-label="Lompat ke huruf">
          <ul className="flex flex-wrap gap-1">
            {ALPHABET.map((letter) => {
              const enabled = letters.has(letter);
              return (
                <li key={letter}>
                  {enabled ? (
                    <a href={`#huruf-${letter}`} className="inline-flex size-8 items-center justify-center rounded-md bg-brand-soft text-sm font-semibold text-brand-strong hover:bg-brand hover:text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{letter}</a>
                  ) : (
                    <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-md text-sm text-border-strong">{letter}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <p role="status" className="text-sm text-muted">{results.length} masalah ditemukan.</p>

      {groups.length === 0 ? (
        <EmptyState title="Belum ada masalah yang cocok" description="Ubah kata kunci atau pilih Semua bidang. Atau ceritakan masalahmu lewat Cek Masalah." />
      ) : (
        <div className="space-y-8">
          {groups.map(({ letter, items }) => (
            <section key={letter} id={`huruf-${letter}`} aria-labelledby={`judul-${letter}`} className="scroll-mt-40 space-y-3">
              <h2 id={`judul-${letter}`} className="border-b border-border pb-1 font-serif text-2xl font-semibold text-brand-strong">{letter}</h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {items.map((problem) => (
                  <li key={problem.slug} className="flex">
                    <Link
                      href={`/masalah/${problem.slug}`}
                      className="flex w-full flex-col gap-2 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{problem.title}</span>
                        <Badge tone="info">{findCategory(problem.category)?.name}</Badge>
                      </span>
                      <span className="text-sm leading-relaxed text-muted">{problem.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

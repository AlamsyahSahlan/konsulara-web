import { PROBLEMS_DATA } from "@/features/sinara/problems-data";
import type { BusinessProblem } from "@/features/sinara/problems-types";

export type { BusinessProblem } from "@/features/sinara/problems-types";

export const PROBLEMS: readonly BusinessProblem[] = [...PROBLEMS_DATA].sort((a, b) => a.title.localeCompare(b.title, "id"));

export function findProblem(slug: string): BusinessProblem | undefined {
  return PROBLEMS.find((problem) => problem.slug === slug);
}

export function problemLetter(problem: BusinessProblem): string {
  return problem.title.trim().charAt(0).toUpperCase();
}

export const ALPHABET: readonly string[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function availableLetters(list: readonly BusinessProblem[] = PROBLEMS): ReadonlySet<string> {
  return new Set(list.map(problemLetter));
}

export function groupByLetter(list: readonly BusinessProblem[]): { letter: string; items: BusinessProblem[] }[] {
  const groups = new Map<string, BusinessProblem[]>();
  for (const problem of list) {
    const letter = problemLetter(problem);
    groups.set(letter, [...(groups.get(letter) ?? []), problem]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([letter, items]) => ({ letter, items }));
}

export function searchProblems(list: readonly BusinessProblem[], query: string): BusinessProblem[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...list];
  return list.filter((problem) => {
    const haystack = [problem.title, problem.summary, ...problem.keywords].join(" ").toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export function relatedProblems(problem: BusinessProblem, limit = 4): BusinessProblem[] {
  return PROBLEMS.filter((item) => item.slug !== problem.slug && (item.category === problem.category || problem.alsoCategories?.includes(item.category)))
    .slice(0, limit);
}

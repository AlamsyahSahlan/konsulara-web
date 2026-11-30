import { describe, expect, it } from "vitest";

import { CATEGORIES, QUICK_COMPLAINTS, findCategory } from "@/features/sinara/categories";
import {
  ALPHABET, PROBLEMS, availableLetters, findProblem, groupByLetter, problemLetter, relatedProblems, searchProblems,
} from "@/features/sinara/problems";

describe("Masalah Bisnis A-Z", () => {
  it("memiliki 24 entri unik dengan slug yang valid dan urutan alfabet", () => {
    expect(PROBLEMS).toHaveLength(24);
    expect(new Set(PROBLEMS.map((item) => item.slug)).size).toBe(24);
    for (const problem of PROBLEMS) expect(problem.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const titles = PROBLEMS.map((item) => item.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, "id")));
  });

  it("setiap entri lengkap dan merujuk bidang, keluhan, dan alat yang ada", () => {
    const complaintIds = new Set(QUICK_COMPLAINTS.map((item) => item.id));
    const used = new Set<string>();
    for (const problem of PROBLEMS) {
      expect(findCategory(problem.category)).toBeDefined();
      for (const id of problem.alsoCategories ?? []) expect(findCategory(id)).toBeDefined();
      expect(problem.summary.length).toBeGreaterThan(60);
      expect(problem.signs.length).toBeGreaterThanOrEqual(3);
      expect(problem.causes.length).toBeGreaterThanOrEqual(3);
      expect(problem.steps.length).toBeGreaterThanOrEqual(3);
      expect(problem.whenToSeeConsultant.length).toBeGreaterThanOrEqual(2);
      expect(problem.keywords.length).toBeGreaterThanOrEqual(5);
      for (const keyword of problem.keywords) expect(keyword).toBe(keyword.toLowerCase());
      if (problem.complaintId) {
        expect(complaintIds.has(problem.complaintId)).toBe(true);
        expect(used.has(problem.complaintId)).toBe(false);
        used.add(problem.complaintId);
      }
    }
  });

  it("setiap bidang punya minimal satu masalah", () => {
    for (const category of CATEGORIES) expect(PROBLEMS.some((item) => item.category === category.id)).toBe(true);
  });

  it("isi tidak memuat klaim statistik atau nomor pasal yang mudah usang", () => {
    const text = JSON.stringify(PROBLEMS);
    expect(text).not.toMatch(/\b\d{1,3} ?%/);
    expect(text).not.toMatch(/menurut (penelitian|survei|studi)/i);
    expect(text).not.toMatch(/\bpasal\b/i);
    expect(text).not.toMatch(/Rp ?\d/);
  });

  it("findProblem, huruf, dan pengelompokan A-Z", () => {
    expect(findProblem("omzet-turun")?.title).toBe("Omzet Turun");
    expect(findProblem("tidak-ada")).toBeUndefined();
    expect(problemLetter(PROBLEMS[0])).toBe(PROBLEMS[0].title[0].toUpperCase());
    expect(ALPHABET).toHaveLength(26);
    const groups = groupByLetter(PROBLEMS);
    expect(groups.map((group) => group.letter)).toEqual([...groups.map((group) => group.letter)].sort());
    expect(groups.flatMap((group) => group.items)).toHaveLength(24);
    expect([...availableLetters()].every((letter) => ALPHABET.includes(letter))).toBe(true);
    expect(groupByLetter([])).toEqual([]);
  });

  it("pencarian memakai judul, ringkasan, dan kata kunci; semua kata harus cocok", () => {
    expect(searchProblems(PROBLEMS, "")).toHaveLength(24);
    expect(searchProblems(PROBLEMS, "   ")).toHaveLength(24);
    expect(searchProblems(PROBLEMS, "OMZET").map((item) => item.slug)).toContain("omzet-turun");
    expect(searchProblems(PROBLEMS, "izin usaha").map((item) => item.slug)).toContain("belum-punya-izin-usaha");
    expect(searchProblems(PROBLEMS, "zzzzqq")).toEqual([]);
    expect(searchProblems(PROBLEMS, "omzet zzzzqq")).toEqual([]);
  });

  it("masalah terkait berasal dari bidang yang sama dan tidak memuat dirinya sendiri", () => {
    const problem = findProblem("omzet-turun");
    if (!problem) throw new Error("fixture");
    const related = relatedProblems(problem);
    expect(related.length).toBeGreaterThan(0);
    expect(related.length).toBeLessThanOrEqual(4);
    expect(related.some((item) => item.slug === problem.slug)).toBe(false);
    expect(related.every((item) => item.category === problem.category || problem.alsoCategories?.includes(item.category))).toBe(true);
  });
});

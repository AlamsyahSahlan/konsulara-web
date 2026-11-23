import type { CategoryId } from "@/features/sinara/categories";

// Padanan "Penyakit A-Z" di Alodokter: satu halaman per masalah bisnis umum.
export type BusinessProblem = {
  slug: string;
  title: string;
  category: CategoryId;
  alsoCategories?: readonly CategoryId[];
  summary: string;
  signs: readonly string[];
  causes: readonly string[];
  steps: readonly string[];
  whenToSeeConsultant: readonly string[];
  // Kata kunci huruf kecil untuk pencarian.
  keywords: readonly string[];
  // ID keluhan cepat (QUICK_COMPLAINTS) yang paling mewakili masalah ini, bila ada.
  complaintId?: string;
};

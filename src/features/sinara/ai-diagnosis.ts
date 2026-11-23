import { findCategory } from "@/features/sinara/categories";
import type { ConsultResult } from "@/features/sinara/consult-contract";
import { recommendConsultants, type CategoryScore, type Diagnosis } from "@/features/sinara/diagnosis";

function scoreOf(id: string, share: number): CategoryScore | null {
  const category = findCategory(id);
  return category ? { category, score: 1, share } : null;
}

// Mengubah keluaran model menjadi Diagnosis yang sama dengan jalur MOCK. Konsultan selalu dipilih
// dari katalog aplikasi, bukan oleh model, sehingga tidak ada konsultan karangan.
export function diagnosisFromAI(result: ConsultResult, source: "copilot" | "gemini" = "copilot"): Diagnosis | null {
  const primary = result.categoryId === "unknown" ? null : scoreOf(result.categoryId, 1);
  if (!primary) return null;
  const others = result.relatedCategoryIds
    .filter((id, index, list) => id !== primary.category.id && list.indexOf(id) === index)
    .map((id) => scoreOf(id, 0))
    .filter((item): item is CategoryScore => item !== null);
  return {
    primary,
    others,
    confidence: result.confidence,
    urgency: result.urgency,
    urgencyReasons: result.urgencyReasons,
    summary: result.limitations.trim() || "Analisis awal oleh AI. Konsultan akan menilai kondisi usahamu secara langsung.",
    causes: result.causes.length > 0 ? result.causes : primary.category.causes,
    nextSteps: result.nextSteps.length > 0 ? result.nextSteps : primary.category.nextSteps,
    consultants: recommendConsultants(primary.category.id, others.map((item) => item.category.id)),
    source,
  };
}

export function replyText(result: ConsultResult): string {
  const question = result.followUpQuestion.trim();
  return question && !result.reply.includes(question) ? `${result.reply}\n\n${question}` : result.reply;
}

import { CATEGORIES, QUICK_COMPLAINTS, findCategory, type CategoryId, type ProblemCategory } from "@/features/sinara/categories";
import { CONSULTANTS, type Consultant } from "@/features/sinara/consultants";

export type Stage = "ide" | "baru" | "berjalan" | "mapan";
export type Trend = "turun" | "stabil" | "naik";
export type Duration = "minggu" | "bulan" | "tahun";
export type Level = "rendah" | "sedang" | "tinggi";

export type Facts = { stage?: Stage; trend?: Trend; duration?: Duration };

export type DiagnosisInput = {
  text: string;
  complaintIds?: readonly string[];
  facts?: Facts;
};

export type CategoryScore = { category: ProblemCategory; score: number; share: number };

export type Diagnosis = {
  primary: CategoryScore | null;
  others: readonly CategoryScore[];
  confidence: Level;
  urgency: Level;
  urgencyReasons: readonly string[];
  summary: string;
  causes: readonly string[];
  nextSteps: readonly string[];
  consultants: readonly Consultant[];
  // Asal hasil. Tanpa nilai berarti pencocokan kata kunci (MOCK).
  source?: "mock" | "copilot" | "gemini";
};

export const STAGE_LABEL: Record<Stage, string> = {
  ide: "Baru punya ide",
  baru: "Baru berjalan (< 1 tahun)",
  berjalan: "Berjalan 1–3 tahun",
  mapan: "Sudah mapan (> 3 tahun)",
};
export const TREND_LABEL: Record<Trend, string> = { turun: "Menurun", stabil: "Stabil", naik: "Naik" };
export const DURATION_LABEL: Record<Duration, string> = {
  minggu: "Beberapa minggu",
  bulan: "Beberapa bulan",
  tahun: "Lebih dari setahun",
};
export const LEVEL_LABEL: Record<Level, string> = { rendah: "Rendah", sedang: "Sedang", tinggi: "Tinggi" };

const URGENT_PHRASES = [
  "bangkrut", "gulung tikar", "mau tutup", "terpaksa tutup", "pailit", "utang menumpuk", "hutang menumpuk",
  "terlilit", "ditagih", "tidak bisa bayar", "gagal bayar", "rugi terus", "gaji tidak terbayar", "pinjol",
];

export function normalize(text: string): string {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}

// Kata pendek harus cocok utuh agar "kas" tidak menangkap "kasir" dan "tim" tidak menangkap "timbang".
function containsKeyword(normalizedText: string, keyword: string): boolean {
  const normalizedKeyword = normalize(keyword).trim();
  return normalizedKeyword.length <= 3
    ? normalizedText.includes(` ${normalizedKeyword} `)
    : normalizedText.includes(` ${normalizedKeyword}`);
}

export function scoreCategories(text: string, complaintIds: readonly string[] = []): CategoryScore[] {
  const normalized = normalize(text);
  const raw = new Map<CategoryId, number>();
  for (const category of CATEGORIES) {
    let score = 0;
    for (const keyword of category.keywords) {
      if (containsKeyword(normalized, keyword)) score += keyword.includes(" ") ? 2 : 1;
    }
    raw.set(category.id, score);
  }
  for (const id of new Set(complaintIds)) {
    const complaint = QUICK_COMPLAINTS.find((item) => item.id === id);
    if (!complaint) continue;
    for (const [categoryId, weight] of Object.entries(complaint.weights) as [CategoryId, number][]) {
      raw.set(categoryId, (raw.get(categoryId) ?? 0) + weight);
    }
  }
  const total = [...raw.values()].reduce((sum, value) => sum + value, 0);
  return CATEGORIES.map((category) => {
    const score = raw.get(category.id) ?? 0;
    return { category, score, share: total === 0 ? 0 : score / total };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
}

export function assessUrgency(text: string, facts: Facts = {}): { level: Level; reasons: string[] } {
  const normalized = normalize(text);
  const reasons: string[] = [];
  let points = 0;
  const hit = URGENT_PHRASES.find((phrase) => containsKeyword(normalized, phrase));
  if (hit) {
    points += 2;
    reasons.push(`Ada tanda kondisi mendesak pada ceritamu (“${hit}”).`);
  }
  if (facts.trend === "turun") {
    points += 1;
    reasons.push("Kinerja usaha sedang menurun.");
    if (facts.duration === "bulan" || facts.duration === "tahun") {
      points += 1;
      reasons.push("Penurunan sudah berlangsung berbulan-bulan, bukan sesaat.");
    }
  }
  const level: Level = points >= 3 ? "tinggi" : points >= 1 ? "sedang" : "rendah";
  return { level, reasons };
}

export function recommendConsultants(primary: CategoryId | null, others: readonly CategoryId[] = [], limit = 3, available: readonly Consultant[] = CONSULTANTS): Consultant[] {
  if (!primary) return [];
  return available
    .map((consultant) => {
      let score = 0;
      if (consultant.categories.includes(primary)) score += 3;
      if (others.some((id) => consultant.categories.includes(id))) score += 1;
      if (score === 0) return null;
      return { consultant, score: score + (consultant.online ? 0.5 : 0) + consultant.rating / 10 };
    })
    .filter((item): item is { consultant: Consultant; score: number } => item !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.consultant);
}

function confidenceOf(primary: CategoryScore | null): Level {
  if (!primary) return "rendah";
  if (primary.score >= 4 && primary.share >= 0.5) return "tinggi";
  if (primary.score >= 2) return "sedang";
  return "rendah";
}

// Agen Diagnosa (MOCK): pencocokan kata kunci deterministik, bukan model AI dan bukan penilaian profesional.
export function diagnose(input: DiagnosisInput): Diagnosis {
  const facts = input.facts ?? {};
  const scores = scoreCategories(input.text, input.complaintIds);
  const primary = scores[0] ?? null;
  const others = primary
    ? scores.slice(1, 3).filter((item) => item.score >= Math.max(1, primary.score * 0.4))
    : [];
  const urgency = assessUrgency(input.text, facts);
  const consultants = recommendConsultants(primary?.category.id ?? null, others.map((item) => item.category.id));

  if (!primary) {
    return {
      primary: null, others: [], confidence: "rendah", urgency: urgency.level, urgencyReasons: urgency.reasons,
      summary: "Belum cukup informasi untuk menentukan bidang masalah. Ceritakan lebih rinci atau pilih keluhan yang paling mendekati.",
      causes: [], nextSteps: [], consultants: [],
    };
  }

  const confidence = confidenceOf(primary);
  const stageNote = facts.stage === "ide"
    ? " Karena masih tahap ide, uji dulu ke calon pembeli sebelum mengeluarkan modal besar."
    : "";
  const otherNote = others.length > 0
    ? ` Bidang lain yang mungkin ikut berperan: ${others.map((item) => item.category.name).join(", ")}.`
    : "";
  return {
    primary, others, confidence, urgency: urgency.level, urgencyReasons: urgency.reasons,
    summary: `Dari ceritamu, masalah utamanya kemungkinan ada di bidang ${primary.category.name}.${otherNote}${stageNote}`,
    causes: primary.category.causes,
    nextSteps: primary.category.nextSteps,
    consultants,
  };
}

export function categoryName(id: string): string {
  return findCategory(id)?.name ?? id;
}

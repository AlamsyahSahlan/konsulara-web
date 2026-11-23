import { describe, expect, it } from "vitest";

import { diagnosisFromAI, replyText } from "@/features/sinara/ai-diagnosis";
import { consultRequestSchema, consultResultSchema, type ConsultResult } from "@/features/sinara/consult-contract";

const base: ConsultResult = {
  reply: "Dugaanku ada di pemasaran.", categoryId: "pemasaran", confidence: "sedang", urgency: "tinggi",
  urgencyReasons: ["Utang menumpuk."], relatedCategoryIds: ["digital", "keuangan"], causes: ["Promosi tidak konsisten."],
  nextSteps: ["Catat omzet per kanal."], followUpQuestion: "Sudah berapa lama?", limitations: "Analisis awal.",
};

describe("diagnosisFromAI", () => {
  it("memetakan hasil model dan memilih konsultan dari katalog aplikasi", () => {
    const diagnosis = diagnosisFromAI(base);
    expect(diagnosis?.source).toBe("copilot");
    expect(diagnosis?.primary?.category.id).toBe("pemasaran");
    expect(diagnosis?.others.map((item) => item.category.id)).toEqual(["digital", "keuangan"]);
    expect(diagnosis).toMatchObject({ confidence: "sedang", urgency: "tinggi", causes: ["Promosi tidak konsisten."], summary: "Analisis awal." });
    expect(diagnosis?.consultants.length).toBeGreaterThan(0);
    expect(diagnosis?.consultants.every((item) => item.categories.includes("pemasaran") || item.categories.includes("digital") || item.categories.includes("keuangan"))).toBe(true);
  });

  it("unknown tidak menghasilkan diagnosa", () => {
    expect(diagnosisFromAI({ ...base, categoryId: "unknown" })).toBeNull();
  });

  it("mengisi penyebab/langkah dari bidang bila model mengosongkannya dan membuang duplikat bidang", () => {
    const diagnosis = diagnosisFromAI({ ...base, causes: [], nextSteps: [], limitations: " ", relatedCategoryIds: ["pemasaran", "digital", "digital"] });
    expect(diagnosis?.causes.length).toBe(3);
    expect(diagnosis?.nextSteps.length).toBe(3);
    expect(diagnosis?.others.map((item) => item.category.id)).toEqual(["digital"]);
    expect(diagnosis?.summary).toContain("Konsultan akan menilai");
  });
});

describe("replyText", () => {
  it("menambahkan pertanyaan lanjutan tanpa menggandakan", () => {
    expect(replyText(base)).toBe("Dugaanku ada di pemasaran.\n\nSudah berapa lama?");
    expect(replyText({ ...base, followUpQuestion: "" })).toBe(base.reply);
    expect(replyText({ ...base, reply: "Sudah berapa lama? Ceritakan.", followUpQuestion: "Sudah berapa lama?" })).toBe("Sudah berapa lama? Ceritakan.");
  });
});

describe("kontrak", () => {
  it("permintaan wajib bersetuju dan berakhir pada pesan pengguna", () => {
    const ok = { consent: true, messages: [{ role: "user", text: "halo" }] };
    expect(consultRequestSchema.safeParse(ok).success).toBe(true);
    expect(consultRequestSchema.safeParse({ ...ok, consent: false }).success).toBe(false);
    expect(consultRequestSchema.safeParse({ ...ok, messages: [{ role: "agent", text: "hai" }] }).success).toBe(false);
    expect(consultRequestSchema.safeParse({ ...ok, messages: Array.from({ length: 13 }, () => ({ role: "user", text: "a" })) }).success).toBe(false);
  });

  it("hasil model menolak bidang tak dikenal dan field tambahan", () => {
    expect(consultResultSchema.safeParse(base).success).toBe(true);
    expect(consultResultSchema.safeParse({ ...base, categoryId: "hukum" }).success).toBe(false);
    expect(consultResultSchema.safeParse({ ...base, consultantIds: ["x"] }).success).toBe(false);
    expect(consultResultSchema.safeParse({ ...base, relatedCategoryIds: ["digital", "keuangan", "sdm"] }).success).toBe(false);
  });
});

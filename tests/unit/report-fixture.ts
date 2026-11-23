import { analysisDetailSchema } from "@/features/analyses/analysis-contract";

export function reportFixture() {
  const at = "2026-10-17T03:00:00.000Z";
  const ownerId = "11111111-1111-4111-8111-111111111111";
  const workspaceId = "22222222-2222-4222-8222-222222222222";
  const ideas = ["idea-1", "idea-2"].map((id, index) => ({
    id, title: `Kaos komunitas ${index + 1} (MOCK)`, description: "Template kaos pesanan, bukan rekomendasi pasar.",
    rationale: "Ilustrasi penggunaan kemampuan desain dan modal pengguna.", estimatedCapital: 500000,
    assumptions: ["Alokasi uji, bukan harga pemasok."], risks: ["Permintaan belum diverifikasi."],
    validationSteps: ["Wawancarai calon pelanggan sebelum membuat stok."],
  }));
  const versions = ideas.map((idea, index) => ({
    version: index + 1, attemptNumber: index + 1, createdAt: at, plan: {
      ideaId: idea.id, title: `Rencana kaos ${index + 1} (MOCK)`, overview: "Draf pengujian backend, bukan rencana tervalidasi.",
      customers: "Komunitas kampus", offer: idea.description, channels: ["Validasi melalui komunitas"],
      firstSteps: idea.validationSteps, costs: [{ item: "Alokasi bahan ilustratif", estimate: 200000 }, { item: "Alokasi uji desain", estimate: 50000 }],
      assumptions: idea.assumptions, risks: idea.risks, limitations: ["MOCK: perlu review manusia."],
    },
  }));
  return analysisDetailSchema.parse({
    storage: "sqlite-local", principal: { ownerId, workspaceId, role: "operator" },
    analysis: {
      id: "33333333-3333-4333-8333-333333333333", ownerId, workspaceId, title: "Kaos komunitas kampus",
      version: "1.2.0", revision: 10, mode: "mock", createdAt: at, updatedAt: at,
      status: "completed", planStatus: "completed", selectedIdeaId: "idea-2", activePlanVersion: 2,
      input: { purpose: "develop", businessStatus: "starting", capital: 2000000, businessModel: "on_demand",
        unitCost: 35000, unitPrice: 55000, interests: "Kaos", location: "Dekat kampus",
        targetCustomers: "Mahasiswa", resources: "Desain grafis", constraints: "Takut stok tidak laku",
        initialIdea: "Kaos komunitas kampus", dataAllowed: true },
      result: { summary: "MOCK: dua alternatif untuk menguji aplikasi.", ideas, limitations: ["Bukan riset pasar nyata."] },
      plan: versions[1].plan, planVersions: versions, error: null, planError: null,
      attempts: ["analysis", "plan", "plan"].map((operation) => ({
        operation, status: "completed", startedAt: at, finishedAt: at, error: null,
        correlationId: "44444444-4444-4444-8444-444444444444",
      })),
      audit: [{ at, actor: ownerId, event: "Data sintetis tes laporan." }],
    },
  });
}

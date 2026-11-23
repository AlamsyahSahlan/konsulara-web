import "server-only";
import { supportInputSchema, analystInputSchema, reportInputSchema } from "@/features/agent-registry/registry";
import type { AgentProvider } from "@/server/agents/provider";
import { calculateStatistics } from "@/server/agents/statistics";

export const mockAgentProvider: AgentProvider = {
  mode: "mock",
  async execute(config, input, signal) {
    signal.throwIfAborted();
    switch (config.id) {
      case "customer-support": {
        const { message } = supportInputSchema.parse(input);
        const lower = message.toLocaleLowerCase("id-ID");
        const category = /rusak|kecewa|komplain|belum sampai|keluhan/.test(lower) ? "keluhan"
          : /tolong|mohon|minta/.test(lower) ? "permintaan"
          : /\?|apakah|bagaimana|berapa|kapan/.test(lower) ? "pertanyaan" : "lainnya";
        return {
          category,
          draft: `DRAF MOCK — Terima kasih atas pesan Anda. ${category === "keluhan" ? "Kami memahami kendala yang Anda sampaikan." : "Kami telah menerima pertanyaan atau permintaan Anda."} Tim perlu meninjau detail dan kebijakan usaha sebelum memberikan jawaban yang terkonfirmasi.`,
          needsHumanReview: true,
          limitations: ["Klasifikasi berbasis kata kunci, bukan model AI.", "Konteks bisnis belum ditafsirkan secara semantik. Operator wajib menyesuaikan draf; tidak ada pesan dikirim."],
        };
      }
      case "data-analyst": {
        const data = analystInputSchema.parse(input);
        const statistics = calculateStatistics(data);
        return {
          rowCount: data.rows.length,
          statistics,
          summary: `MOCK — ${data.rows.length} baris dianalisis. ${statistics.map((item) => `${item.column}: rentang ${item.min} sampai ${item.max}, rata-rata ${item.mean}.`).join(" ")}`,
          limitations: ["Statistik deskriptif deterministik; pertanyaan bebas belum ditafsirkan model AI.", "Tidak menyimpulkan sebab, tren waktu, prediksi, atau jaminan keuntungan. Aritmetika memakai number JavaScript, bukan akuntansi presisi desimal."],
        };
      }
      case "report-generator": {
        const data = reportInputSchema.parse(input);
        return {
          title: data.title,
          sections: data.sources.map((source) => ({
            heading: `Hasil ${source.agentName}`, sourceId: source.sourceId, content: source.content,
          })),
          limitations: ["MOCK — laporan hanya menata teks sumber yang diberikan, bukan sintesis model AI.", "Agent tidak memverifikasi sumber secara mandiri. Pada uji agent langsung, sourceId berasal dari pengguna; pada workflow, sumber dipetakan engine. Tinjau asal dan akurasi sumber sebelum menggunakan laporan."],
        };
      }
    }
  },
};

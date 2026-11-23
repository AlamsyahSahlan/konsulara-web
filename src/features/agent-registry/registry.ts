import { z } from "zod";
import { AGENT_CATALOG, type RegistryAgentId } from "@/features/agent-registry/catalog";

const text = (max: number) => z.string().trim().min(1).max(max);
const columnName = text(64).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/).refine(
  (name) => !["constructor", "prototype", "__proto__"].includes(name),
  "Nama kolom tidak diizinkan.",
);
const numericCell = z.number().min(-1e12).max(1e12);
const statistic = z.number();

export const supportInputSchema = z.strictObject({
  message: text(4000),
  businessContext: text(2000),
});
export const supportOutputSchema = z.strictObject({
  category: z.enum(["pertanyaan", "keluhan", "permintaan", "lainnya"]),
  draft: text(6000),
  needsHumanReview: z.literal(true),
  limitations: z.array(text(500)).min(1).max(5),
});

export const analystInputSchema = z.strictObject({
  question: text(1000),
  numericColumns: z.array(columnName).min(1).max(10),
  rows: z.array(z.record(columnName, z.union([numericCell, z.string().max(200), z.boolean(), z.null()]))).min(1).max(100),
}).superRefine((input, ctx) => {
  if (new Set(input.numericColumns).size !== input.numericColumns.length) {
    ctx.addIssue({ code: "custom", path: ["numericColumns"], message: "Kolom numerik tidak boleh duplikat." });
  }
  for (const [index, row] of input.rows.entries()) {
    if (Object.keys(row).length > 20) {
      ctx.addIssue({ code: "custom", path: ["rows", index], message: "Maksimal 20 kolom per baris." });
    }
    for (const column of input.numericColumns) {
      if (!Object.hasOwn(row, column) || !numericCell.safeParse(row[column]).success) {
        ctx.addIssue({ code: "custom", path: ["rows", index, column], message: "Kolom wajib berisi angka, bukan teks/null." });
      }
    }
  }
});
export const analystOutputSchema = z.strictObject({
  rowCount: z.number().int().min(1).max(100),
  statistics: z.array(z.strictObject({
    column: columnName,
    count: z.number().int().min(1).max(100),
    sum: statistic, min: statistic, max: statistic, mean: statistic,
  })).min(1).max(10),
  summary: text(6000),
  limitations: z.array(text(500)).min(1).max(5),
});

export const reportInputSchema = z.strictObject({
  title: text(150),
  sources: z.array(z.strictObject({
    sourceId: text(100),
    agentName: text(100),
    content: text(3000),
  })).min(1).max(10),
}).superRefine((input, ctx) => {
  if (new Set(input.sources.map((source) => source.sourceId)).size !== input.sources.length) {
    ctx.addIssue({ code: "custom", path: ["sources"], message: "sourceId tidak boleh duplikat." });
  }
});
export const reportOutputSchema = z.strictObject({
  title: text(150),
  sections: z.array(z.strictObject({
    heading: text(200), sourceId: text(100), content: text(3000),
  })).min(1).max(10),
  limitations: z.array(text(500)).min(1).max(5),
});

export const AGENT_SCHEMAS = {
  "customer-support": {
    input: supportInputSchema, output: supportOutputSchema,
    example: { message: "Pesanan kaos saya belum sampai. Tolong bantu periksa.", businessContext: "Toko kaos online. Operator akan memeriksa pesanan secara manual." },
  },
  "data-analyst": {
    input: analystInputSchema, output: analystOutputSchema,
    example: {
      question: "Ringkas omzet dan biaya dari data ini.",
      numericColumns: ["omzet", "biaya"],
      rows: [{ periode: "Januari", omzet: 10000000, biaya: 11500000 }, { periode: "Februari", omzet: 12000000, biaya: 11000000 }],
    },
  },
  "report-generator": {
    input: reportInputSchema, output: reportOutputSchema,
    example: {
      title: "Ringkasan evaluasi usaha",
      sources: [{ sourceId: "contoh-hasil-1", agentName: "Data Analyst Agent", content: "Contoh hasil sebelumnya: omzet Januari Rp10.000.000 dan biaya Rp11.500.000. Data berasal dari pengguna." }],
    },
  },
} satisfies Record<RegistryAgentId, { input: z.ZodType; output: z.ZodType; example: unknown }>;

export const AGENT_REGISTRY = AGENT_CATALOG.map((config) => ({
  ...config,
  ...AGENT_SCHEMAS[config.id],
}));

export function findAgentDefinition(id: string) {
  return AGENT_REGISTRY.find((agent) => agent.id === id);
}

import { z } from "zod";

export const financeIdeaIdSchema = z.enum(["idea-1", "idea-2", "idea-3"]);
export const FINANCIAL_INPUT_MAX_BYTES = 30 * 1024;
const name = z.string().trim().min(1, "Nama wajib diisi.").max(120);
const moneyPrecision = "Gunakan maksimal dua angka desimal untuk rupiah.";
const quantityPrecision = "Gunakan maksimal tiga angka desimal; ubah satuan bila perlu.";
const hasMoneyPrecision = (value: number) => Math.round(value * 100) / 100 === value;
const hasQuantityPrecision = (value: number) => Math.round(value * 1000) / 1000 === value;
const money = z.number().min(0).max(1e9).refine(hasMoneyPrecision, moneyPrecision).nullable();
const quantity = z.number().min(0.001).max(10000).refine(hasQuantityPrecision, quantityPrecision).nullable();
const units = z.number().int().min(0).max(10000).nullable();
const reference = z.string().trim().max(250);

export const materialSchema = z.strictObject({
  item: name, unit: z.string().trim().min(1).max(30),
  purchaseQuantity: quantity, purchasePrice: money,
  usedQuantity: z.number().min(0).max(10000).refine(hasQuantityPrecision, quantityPrecision).nullable(), reference,
});
export const expenseSchema = z.strictObject({
  item: name, amount: money, period: z.enum(["sale", "day", "month"]), reference,
});
export const investmentSchema = z.strictObject({ item: name, amount: money, reference });
export const EXPENSE_PERIOD_LABELS = { sale: "Per unit terjual", day: "Per hari buka", month: "Per bulan" };
export const SCENARIO_LABELS = { low: "Sepi", base: "Target utama", high: "Ramai" };
export const financialInputSchema = z.strictObject({
  productName: z.string().trim().min(1).max(150), unit: z.string().trim().min(1).max(30),
  packageDescription: z.string().trim().max(600),
  budget: z.number().min(0).max(1e12).refine(hasMoneyPrecision, moneyPrecision).nullable(),
  batchUnits: z.number().int().min(1).max(10000).nullable(),
  productionPerDay: units, salePrice: money,
  daysPerMonth: z.number().int().min(1).max(31).nullable(),
  soldPerDay: z.strictObject({ low: units, base: units, high: units }),
  materials: z.array(materialSchema).max(20), materialsComplete: z.boolean(),
  expenses: z.array(expenseSchema).max(16), expensesComplete: z.boolean(),
  investments: z.array(investmentSchema).max(12), investmentsComplete: z.boolean(),
  observations: z.string().trim().max(1200), competitors: z.string().trim().max(1000),
  advantage: z.string().trim().max(1000), validation: z.string().trim().max(1000),
}).superRefine((value, ctx) => {
  if (new TextEncoder().encode(JSON.stringify(value)).byteLength > FINANCIAL_INPUT_MAX_BYTES) {
    ctx.addIssue({ code: "custom", message: "Rincian maksimal 30 KiB. Ringkas nama, sumber harga atau catatan lokasi sebelum menyimpan." });
  }
  const scenarios = ["low", "base", "high"] as const;
  for (const [index, key] of scenarios.entries()) {
    const sold = value.soldPerDay[key];
    if (sold !== null && value.productionPerDay !== null && sold > value.productionPerDay) {
      ctx.addIssue({ code: "custom", path: ["soldPerDay", key], message: "Penjualan tidak boleh melebihi jumlah yang diproduksi per hari." });
    }
    if (sold !== null && scenarios.slice(0, index).some((prior) => value.soldPerDay[prior] !== null && value.soldPerDay[prior]! > sold)) {
      ctx.addIssue({ code: "custom", path: ["soldPerDay", key], message: "Target harus berurutan: sepi <= target utama <= ramai." });
    }
  }
  if (value.materialsComplete && value.materials.some((row) => row.purchaseQuantity === null || row.purchasePrice === null || row.usedQuantity === null)) {
    ctx.addIssue({ code: "custom", path: ["materialsComplete"], message: "Lengkapi angka bahan atau hapus centang konfirmasi kelengkapan bahan." });
  }
  for (const [rows, complete, path] of [
    [value.expenses, value.expensesComplete, "expensesComplete"],
    [value.investments, value.investmentsComplete, "investmentsComplete"],
  ] as const) {
    if (complete && rows.some((row) => row.amount === null)) ctx.addIssue({ code: "custom", path: [path], message: "Lengkapi nominal biaya atau hapus centang konfirmasi kelengkapannya." });
  }
  const batch = value.materials.reduce((sum, row) => sum + (row.purchaseQuantity !== null && row.purchasePrice !== null && row.usedQuantity !== null
    ? row.usedQuantity / row.purchaseQuantity * row.purchasePrice : 0), 0);
  const daily = value.batchUnits !== null && value.productionPerDay !== null ? batch / value.batchUnits * value.productionPerDay : batch;
  const other = value.expenses.reduce((sum, row) => sum + (row.amount ?? 0) * (row.period === "sale" ? value.productionPerDay ?? 1 : 1), 0);
  if (batch > 1e12 || (daily + other) * (value.daysPerMonth ?? 31) > 1e12) {
    ctx.addIssue({ code: "custom", path: ["materials"], message: "Hasil perhitungan biaya terlalu besar. Periksa satuan pembelian, pemakaian dan jumlah produksi." });
  }
  if ((value.salePrice ?? 0) * Math.max(...Object.values(value.soldPerDay).map((sold) => sold ?? 0)) * (value.daysPerMonth ?? 31) > 1e12) {
    ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Hasil omzet terlalu besar. Periksa harga, target penjualan dan hari buka." });
  }
});
export type FinancialInput = z.infer<typeof financialInputSchema>;
export const financialWorksheetSchema = z.strictObject({
  ideaId: financeIdeaIdSchema, updatedAt: z.iso.datetime(), input: financialInputSchema,
});
export type FinancialWorksheet = z.infer<typeof financialWorksheetSchema>;

export function emptyFinancialInput(productName: string, budget: number): FinancialInput {
  return {
    productName, budget, unit: "unit", packageDescription: "", batchUnits: null, productionPerDay: null,
    salePrice: null, daysPerMonth: null, soldPerDay: { low: null, base: null, high: null },
    materials: [], materialsComplete: false, expenses: [], expensesComplete: false,
    investments: [], investmentsComplete: false, observations: "", competitors: "", advantage: "", validation: "",
  };
}

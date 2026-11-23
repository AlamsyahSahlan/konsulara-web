import { emptyFinancialInput, FINANCIAL_INPUT_MAX_BYTES, type FinancialInput } from "@/features/analyses/finance-contract";

export function financeFixture(): FinancialInput {
  return {
    ...emptyFinancialInput("Paket nasi tempe - data sintetis tes", 3000000),
    unit: "porsi", packageDescription: "Termasuk nasi dan tempe; harga ini hanya fixture pengujian.",
    batchUnits: 20, productionPerDay: 20, salePrice: 10000, daysPerMonth: 25,
    soldPerDay: { low: 10, base: 15, high: 20 },
    materials: [
      { item: "Tempe", unit: "gram", purchaseQuantity: 1000, purchasePrice: 20000, usedQuantity: 500, reference: "Data sintetis tes, bukan harga pasar" },
      { item: "Beras", unit: "gram", purchaseQuantity: 1000, purchasePrice: 15000, usedQuantity: 1500, reference: "Data sintetis tes" },
      { item: "Minyak", unit: "ml", purchaseQuantity: 1000, purchasePrice: 20000, usedQuantity: 100, reference: "Data sintetis tes" },
      { item: "Bumbu", unit: "paket", purchaseQuantity: 1, purchasePrice: 10000, usedQuantity: 1, reference: "Data sintetis tes" },
    ], materialsComplete: true,
    expenses: [
      { item: "Kemasan", amount: 1000, period: "sale", reference: "Dipasang ketika terjual; data uji" },
      { item: "Gas dan upah harian", amount: 10000, period: "day", reference: "Data sintetis tes" },
      { item: "Sewa", amount: 300000, period: "month", reference: "Data sintetis tes" },
    ], expensesComplete: true,
    investments: [{ item: "Peralatan", amount: 1000000, reference: "Data sintetis tes" }], investmentsComplete: true,
    observations: "Pengamatan sintetis untuk uji, bukan temuan pasar Alauddin.",
    competitors: "Belum melakukan survei pesaing.", advantage: "Menguji kemudahan pemesanan.",
    validation: "Tanyakan minat kepada calon pembeli; belum dilakukan.",
  };
}

export function maximumFinancialFixture(): FinancialInput {
  const input = financeFixture();
  const text = { item: "x".repeat(120), reference: "x".repeat(250) };
  input.productName = "x".repeat(150); input.unit = "x".repeat(30); input.packageDescription = "x".repeat(600);
  input.materials = Array.from({ length: 20 }, () => ({ ...text, unit: "x".repeat(30), purchaseQuantity: 1, purchasePrice: 1, usedQuantity: 1 }));
  input.expenses = Array.from({ length: 16 }, () => ({ ...text, amount: 1, period: "day" }));
  input.investments = Array.from({ length: 12 }, () => ({ ...text, amount: 1 }));
  input.observations = "x".repeat(1200); input.competitors = "x".repeat(1000);
  input.advantage = "x".repeat(1000); input.validation = "x".repeat(1000);
  let remaining = FINANCIAL_INPUT_MAX_BYTES - new TextEncoder().encode(JSON.stringify(input)).byteLength;
  for (const row of input.materials) {
    const count = Math.min(250, Math.floor(remaining / 2));
    row.reference = String.fromCodePoint(0x6587).repeat(count) + "x".repeat(250 - count);
    remaining -= count * 2;
  }
  if (remaining === 1) input.packageDescription = String.fromCodePoint(0xe9) + input.packageDescription.slice(1);
  return input;
}

import { z } from "zod";

export const LEDGER_MAX_ENTRIES = 1100;
const money = z.number({ error: "Isi angka yang valid." }).min(0, "Angka tidak boleh negatif.").max(1e12, "Angka terlalu besar.");
export const ledgerDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat YYYY-MM-DD.")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value && value >= "2000-01-01", "Tanggal tidak valid.");
// Catatan harian pengguna: omzet = uang masuk, biaya = uang keluar pada hari itu.
export const ledgerEntrySchema = z.strictObject({
  date: ledgerDateSchema, revenue: money, expense: money,
  units: z.number().min(0).max(1e7).nullable(),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter.").refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value), "Hapus karakter kontrol dari catatan."),
});
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export const ledgerActionSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("set"), entry: ledgerEntrySchema }),
  z.strictObject({ op: z.literal("delete"), date: ledgerDateSchema }),
]);
export type LedgerAction = z.infer<typeof ledgerActionSchema>;

// Tanggal hari ini menurut WITA, sama dengan zona waktu laporan.
export const todayWita = (now = new Date()) => new Date(now.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);

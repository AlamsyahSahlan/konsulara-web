import "server-only";
import { z } from "zod";

import type { SessionUser } from "@/server/platform/auth";
import { forbidden, invalid } from "@/server/platform/errors";

export const adminReasonSchema = z.string().trim().min(10, "Tulis alasan minimal 10 karakter.").max(300, "Alasan maksimal 300 karakter.");
export const permanentDeleteSchema = z.strictObject({
  reason: adminReasonSchema,
  confirmationName: z.string().trim().min(1, "Ketik nama yang akan dihapus.").max(120),
});

export function assertAdmin(user: SessionUser): void {
  if (user.role !== "admin") throw forbidden("Tindakan ini hanya tersedia untuk admin.");
}

export function requireAdminReason(reason: string | undefined): string {
  const parsed = adminReasonSchema.safeParse(reason);
  if (!parsed.success) throw invalid("Tulis alasan tindakan sepanjang 10-300 karakter.");
  return parsed.data;
}

export function confirmDeletion(name: string, confirmationName: string): void {
  if (name !== confirmationName.trim()) throw invalid("Nama konfirmasi tidak sama. Ketik nama lengkap yang akan dihapus.");
}

import { z } from "zod";
import { analysisStorageSchema } from "@/features/analyses/analysis-contract";

export const backupNameSchema = z.string().regex(/^backup-\d{8}T\d{9}Z-[a-f0-9-]{36}\.sqlite$/);
export const backupInfoSchema = z.strictObject({
  name: backupNameSchema, createdAt: z.iso.datetime(), bytes: z.number().int().nonnegative(),
});
export const storageInfoSchema = z.strictObject({
  storage: analysisStorageSchema, backups: z.array(backupInfoSchema).max(20),
  location: z.string(), analysisCount: z.number().int().nonnegative(), schemaVersion: z.number().int().nonnegative(),
});
export const storageActionSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("backup") }),
  z.strictObject({ action: z.literal("restore"), name: backupNameSchema, confirmed: z.literal(true) }),
]);
export const storageActionResultSchema = z.strictObject({
  action: z.enum(["backup", "restore"]), backup: backupInfoSchema,
});
export type BackupInfo = z.infer<typeof backupInfoSchema>;

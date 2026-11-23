import "server-only";
import { z } from "zod";

import { CONSULTANTS, findConsultant, type Consultant } from "@/features/sinara/consultants";
import { adminReasonSchema, assertAdmin } from "@/server/platform/admin-policy";
import type { SessionUser } from "@/server/platform/auth";
import { audit, getDb, row, rows, transaction } from "@/server/platform/db";
import { notFound } from "@/server/platform/errors";

export type DemoConsultantSettings = {
  enabled: boolean;
  consultants: (Consultant & { hidden: boolean })[];
};

export const demoVisibilitySchema = z.discriminatedUnion("scope", [
  z.strictObject({ scope: z.literal("all"), enabled: z.boolean(), reason: adminReasonSchema }),
  z.strictObject({ scope: z.literal("profile"), id: z.string().min(1).max(80), hidden: z.boolean(), reason: adminReasonSchema }),
]);

export function getDemoSettings(): DemoConsultantSettings {
  const db = getDb();
  const enabled = row<{ value: string }>(db.prepare("SELECT value FROM app_meta WHERE key='demo_consultants_enabled'").get())?.value !== "false";
  const hidden = new Set(rows<{ consultant_id: string }>(db.prepare("SELECT consultant_id FROM demo_consultant_visibility WHERE hidden=1").all()).map((item) => item.consultant_id));
  return { enabled, consultants: CONSULTANTS.map((item) => ({ ...item, hidden: hidden.has(item.id) })) };
}

export function listVisibleDemos(): Consultant[] {
  const settings = getDemoSettings();
  return settings.enabled ? settings.consultants.filter((item) => !item.hidden).map(({ hidden, ...consultant }) => {
    void hidden;
    return consultant;
  }) : [];
}

export function setDemoVisibility(admin: SessionUser, input: z.infer<typeof demoVisibilitySchema>): DemoConsultantSettings {
  assertAdmin(admin);
  transaction((db) => {
    if (input.scope === "all") {
      db.prepare("INSERT INTO app_meta (key,value) VALUES ('demo_consultants_enabled', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(input.enabled));
      audit(admin.id, input.enabled ? "consultant.demo.enable" : "consultant.demo.disable", "demo-consultants", input.reason);
    } else {
      if (!findConsultant(input.id)) throw notFound("Profil contoh");
      db.prepare("INSERT INTO demo_consultant_visibility (consultant_id,hidden) VALUES (?,?) ON CONFLICT(consultant_id) DO UPDATE SET hidden=excluded.hidden").run(input.id, input.hidden ? 1 : 0);
      audit(admin.id, input.hidden ? "consultant.demo.hide" : "consultant.demo.show", input.id, input.reason);
    }
  });
  return getDemoSettings();
}

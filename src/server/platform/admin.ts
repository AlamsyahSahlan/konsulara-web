import "server-only";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { audit, getDb, getStorageStatus, row, rows, transaction } from "@/server/platform/db";
import { conflict, forbidden, notFound } from "@/server/platform/errors";
import { suspendUser } from "@/server/platform/reports";
import type { SessionUser } from "@/server/platform/auth";
import { adminReasonSchema, assertAdmin } from "@/server/platform/admin-policy";
import { notify } from "@/server/platform/notify";

const count = (sql: string, ...args: (string | number)[]): number => row<{ n: number }>(getDb().prepare(sql).get(...args))?.n ?? 0;

export function overview() {
  return {
    users: { pebisnis: count("SELECT COUNT(*) n FROM users WHERE role='pebisnis' AND status!='deleted'"), konsultan: count("SELECT COUNT(*) n FROM users WHERE role='konsultan' AND status!='deleted'") },
    consultants: {
      pending: count("SELECT COUNT(*) n FROM consultants WHERE status='pending' AND archived_at IS NULL"),
      verified: count("SELECT COUNT(*) n FROM consultants c JOIN users u ON u.id=c.owner_user_id WHERE c.status='verified' AND c.archived_at IS NULL AND u.status='active'"),
      archived: count("SELECT COUNT(*) n FROM consultants WHERE archived_at IS NOT NULL"),
    },
    bookings: {
      total: count("SELECT COUNT(*) n FROM bookings"),
      aktif: count("SELECT COUNT(*) n FROM bookings WHERE status IN ('menunggu','dikonfirmasi')"),
      selesai: count("SELECT COUNT(*) n FROM bookings WHERE status='selesai'"),
    },
    orders: { total: count("SELECT COUNT(*) n FROM orders") },
    invoices: {
      dibayar: count("SELECT COUNT(*) n FROM invoices WHERE status='dibayar'"),
      nilaiDibayarIdr: count("SELECT COALESCE(SUM(amount_idr),0) n FROM invoices WHERE status='dibayar'"),
    },
    escrow: {
      ditahanIdr: count("SELECT COALESCE(SUM(amount_idr),0) n FROM escrow_holds WHERE status IN ('ditahan','masa_sanggah')"),
      sengketa: count("SELECT COUNT(*) n FROM escrow_holds WHERE status='sengketa'"),
      siapCairIdr: count("SELECT COALESCE(SUM(amount_idr),0) n FROM escrow_holds WHERE status='siap_cair'"),
      pencairanMenunggu: count("SELECT COUNT(*) n FROM consultant_payouts WHERE status='diproses'"),
    },
    subscriptions: {
      aktif: count("SELECT COUNT(*) n FROM subscriptions WHERE status='aktif'"),
    },
    storage: getStorageStatus(),
    openReports: count("SELECT COUNT(*) n FROM reports WHERE status='open'"),
    questions: count("SELECT COUNT(*) n FROM questions WHERE hidden=0"),
    outbox: count("SELECT COUNT(*) n FROM notifications WHERE channel!='inapp' AND status='dicatat'"),
  };
}

export type AdminUserView = { id: string; email: string; name: string; role: string; status: string; createdAt: string; lastLoginAt: string | null };

export function listUsers(search?: string): AdminUserView[] {
  const term = `%${(search ?? "").replace(/[%_]/g, "")}%`;
  return rows<{ id: string; email: string; name: string; role: string; status: string; created_at: string; last_login_at: string | null }>(
    getDb().prepare("SELECT id,email,name,role,status,created_at,last_login_at FROM users WHERE status!='deleted' AND (email LIKE ? OR name LIKE ?) ORDER BY created_at DESC LIMIT 200").all(term, term),
  ).map((item) => ({ id: item.id, email: item.email, name: item.name, role: item.role, status: item.status, createdAt: item.created_at, lastLoginAt: item.last_login_at }));
}

export const userStatusSchema = z.strictObject({ status: z.enum(["active", "suspended"]), reason: adminReasonSchema });

export function setUserStatus(admin: SessionUser, id: string, input: z.infer<typeof userStatusSchema>): AdminUserView {
  assertAdmin(admin);
  const target = row<AdminUserView>(getDb().prepare("SELECT id,email,name,role,status,created_at AS createdAt,last_login_at AS lastLoginAt FROM users WHERE id=?").get(id));
  if (!target || target.status === "deleted") throw notFound("Pengguna");
  if (target.role === "admin") throw forbidden("Akun admin tidak dapat dinonaktifkan dari sini.");
  if (target.status === input.status) throw conflict("Status pengguna sudah sama.");
  transaction((db) => {
    if (input.status === "suspended") suspendUser(db, id);
    else db.prepare("UPDATE users SET status='active' WHERE id=?").run(id);
    audit(admin.id, input.status === "suspended" ? "user.suspend" : "user.reactivate", id, input.reason);
    notify({ userId: id, event: "user.status", title: input.status === "suspended" ? "Akunmu dinonaktifkan" : "Akunmu diaktifkan kembali", body: input.reason, link: "/akun" });
  });
  return { ...target, status: input.status };
}

export type AuditEntryView = {
  id: number;
  actor: string | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: string;
};

export function listAudit(limit = 100, search?: string): AuditEntryView[] {
  const cleaned = (search ?? "").trim().replace(/[%_]/g, "");
  const term = `%${cleaned}%`;
  const sql = cleaned
    ? `SELECT a.id, a.actor_user_id, u.name AS actor_name, u.email AS actor_email, a.action, a.target, a.detail, a.created_at
       FROM audit_log a LEFT JOIN users u ON u.id=a.actor_user_id
       WHERE a.action LIKE ? OR COALESCE(a.target,'') LIKE ? OR COALESCE(a.detail,'') LIKE ? OR COALESCE(u.name,'') LIKE ? OR COALESCE(u.email,'') LIKE ?
       ORDER BY a.id DESC LIMIT ?`
    : `SELECT a.id, a.actor_user_id, u.name AS actor_name, u.email AS actor_email, a.action, a.target, a.detail, a.created_at
       FROM audit_log a LEFT JOIN users u ON u.id=a.actor_user_id
       ORDER BY a.id DESC LIMIT ?`;
  const list = cleaned
    ? getDb().prepare(sql).all(term, term, term, term, term, limit)
    : getDb().prepare(sql).all(limit);
  return rows<{
    id: number; actor_user_id: string | null; actor_name: string | null; actor_email: string | null;
    action: string; target: string | null; detail: string | null; created_at: string;
  }>(list).map((item) => ({
    id: item.id,
    actor: item.actor_user_id,
    actorName: item.actor_name,
    actorEmail: item.actor_email,
    action: item.action,
    target: item.target,
    detail: item.detail,
    createdAt: item.created_at,
  }));
}

export function exportDatabaseBackup(admin: SessionUser): { filename: string; bytes: Uint8Array } {
  assertAdmin(admin);
  const tempPath = join(tmpdir(), `konsulara-backup-${randomUUID()}.sqlite`);
  const escaped = tempPath.replace(/'/g, "''");
  try {
    audit(admin.id, "admin.backup_download", "platform.sqlite");
    getDb().exec(`VACUUM INTO '${escaped}'`);
    const bytes = new Uint8Array(readFileSync(tempPath));
    const stamp = new Date().toISOString().slice(0, 10);
    return { filename: `konsulara-platform-backup-${stamp}.sqlite`, bytes };
  } finally {
    rmSync(tempPath, { force: true });
  }
}

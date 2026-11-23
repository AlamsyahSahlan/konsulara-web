import "server-only";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";

import { findConsultant } from "@/features/sinara/consultants";
import { getByOwner, getRecord } from "@/server/platform/consultants";
import { getDb, nowIso, row, rows, transaction } from "@/server/platform/db";
import { forbidden, notFound, PlatformError } from "@/server/platform/errors";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";

export const messageSchema = z.strictObject({ text: z.string().trim().min(1, "Pesan tidak boleh kosong.").max(1000, "Pesan maksimal 1000 karakter.") });
export const HIDDEN_TEXT = "[Pesan disembunyikan oleh moderator]";

type ConversationRow = { id: string; booking_id: string; user_id: string; consultant_id: string; status: "open" | "closed"; created_at: string; contact_name: string; date: string; time: string; channel: string };
export type SenderRole = "user" | "consultant" | "operator";

export type ConversationView = {
  id: string; bookingId: string; status: "open" | "closed"; viewerRole: SenderRole; otherName: string; consultantName: string;
  date: string; time: string; channel: string; unread: number; lastText: string | null; lastAt: string | null;
};
export type MessageView = { id: number; senderRole: SenderRole; senderName: string; text: string; createdAt: string; mine: boolean };

const SELECT = `SELECT c.*, b.contact_name, b.date, b.time, b.channel FROM conversations c JOIN bookings b ON b.id=c.booking_id`;

export function consultantName(consultantId: string): string {
  return findConsultant(consultantId)?.name ?? getRecord(consultantId)?.name ?? "Konsultan";
}

// Pihak konsultan: pemilik profil nyata, atau admin sebagai operator untuk profil contoh.
export function consultantSide(user: SessionUser, consultantId: string): "consultant" | "operator" | null {
  if (findConsultant(consultantId)) return user.role === "admin" ? "operator" : null;
  return getByOwner(user.id)?.id === consultantId ? "consultant" : null;
}

export function consultantRecipients(consultantId: string): string[] {
  if (findConsultant(consultantId)) return rows<{ id: string }>(getDb().prepare("SELECT id FROM users WHERE role='admin' AND status='active'").all()).map((item) => item.id);
  const owner = getRecord(consultantId)?.ownerUserId;
  return owner ? [owner] : [];
}

export function openConversation(db: DatabaseSync, booking: { id: string; user_id: string; consultant_id: string }) {
  db.prepare("INSERT OR IGNORE INTO conversations (id,booking_id,user_id,consultant_id,status,created_at) VALUES (?,?,?,?,'open',?)").run(crypto.randomUUID(), booking.id, booking.user_id, booking.consultant_id, nowIso());
}

export function closeConversation(db: DatabaseSync, bookingId: string) {
  db.prepare("UPDATE conversations SET status='closed' WHERE booking_id=?").run(bookingId);
}

function viewerRole(user: SessionUser, conversation: ConversationRow): SenderRole | null {
  if (conversation.user_id === user.id) return "user";
  return consultantSide(user, conversation.consultant_id);
}

function toView(db: DatabaseSync, conversation: ConversationRow, user: SessionUser, role: SenderRole): ConversationView {
  const last = row<{ text: string; created_at: string; hidden: number }>(db.prepare("SELECT text, created_at, hidden FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 1").get(conversation.id));
  const unread = Number((db.prepare(`SELECT COUNT(*) AS n FROM messages m WHERE m.conversation_id=? AND m.sender_user_id!=? AND m.id > COALESCE((SELECT last_read_id FROM conversation_reads WHERE conversation_id=? AND user_id=?),0)`).get(conversation.id, user.id, conversation.id, user.id) as { n: number }).n);
  return {
    id: conversation.id, bookingId: conversation.booking_id, status: conversation.status, viewerRole: role,
    otherName: role === "user" ? consultantName(conversation.consultant_id) : conversation.contact_name,
    consultantName: consultantName(conversation.consultant_id), date: conversation.date, time: conversation.time, channel: conversation.channel,
    unread, lastText: last ? (last.hidden ? HIDDEN_TEXT : last.text.slice(0, 80)) : null, lastAt: last?.created_at ?? null,
  };
}

export function listConversations(user: SessionUser): ConversationView[] {
  const db = getDb();
  const owned = user.role === "admin" ? undefined : getByOwner(user.id)?.id;
  const all = rows<ConversationRow>(db.prepare(`${SELECT} WHERE c.user_id=? OR c.consultant_id=? ORDER BY c.created_at DESC`).all(user.id, owned ?? "-"));
  if (user.role === "admin") {
    const demo = rows<ConversationRow>(db.prepare(`${SELECT} ORDER BY c.created_at DESC`).all()).filter((item) => findConsultant(item.consultant_id));
    for (const item of demo) if (!all.some((existing) => existing.id === item.id)) all.push(item);
  }
  return all.flatMap((item) => {
    const role = viewerRole(user, item);
    return role ? [toView(db, item, user, role)] : [];
  }).sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
}

function loadForUser(user: SessionUser, id: string): { conversation: ConversationRow; role: SenderRole } {
  const conversation = row<ConversationRow>(getDb().prepare(`${SELECT} WHERE c.id=?`).get(id));
  if (!conversation) throw notFound("Percakapan");
  const role = viewerRole(user, conversation);
  if (!role) throw forbidden("Kamu bukan peserta percakapan ini.");
  return { conversation, role };
}

export function getConversation(user: SessionUser, id: string): ConversationView {
  const { conversation, role } = loadForUser(user, id);
  return toView(getDb(), conversation, user, role);
}

export function listMessages(user: SessionUser, id: string, after = 0): { messages: MessageView[]; status: "open" | "closed" } {
  const { conversation } = loadForUser(user, id);
  const db = getDb();
  const list = rows<{ id: number; sender_user_id: string; sender_role: SenderRole; text: string; hidden: number; created_at: string; name: string }>(db.prepare(
    "SELECT m.id, m.sender_user_id, m.sender_role, m.text, m.hidden, m.created_at, u.name FROM messages m JOIN users u ON u.id=m.sender_user_id WHERE m.conversation_id=? AND m.id>? ORDER BY m.id LIMIT 100",
  ).all(id, after));
  const maxId = list.reduce((max, item) => Math.max(max, item.id), 0);
  if (maxId > 0) {
    db.prepare("INSERT INTO conversation_reads (conversation_id,user_id,last_read_id) VALUES (?,?,?) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_read_id=MAX(last_read_id, excluded.last_read_id)").run(id, user.id, maxId);
  }
  const names: Record<SenderRole, string> = { user: conversation.contact_name, consultant: consultantName(conversation.consultant_id), operator: "Operator Konsulara" };
  return {
    status: conversation.status,
    messages: list.map((item) => ({
      id: item.id, senderRole: item.sender_role, senderName: names[item.sender_role], text: item.hidden ? HIDDEN_TEXT : item.text,
      createdAt: item.created_at, mine: item.sender_user_id === user.id,
    })),
  };
}

export function postMessage(user: SessionUser, id: string, text: string): MessageView {
  const { conversation, role } = loadForUser(user, id);
  if (conversation.status !== "open") throw new PlatformError("CONFLICT", "Percakapan ini sudah ditutup karena sesi selesai atau dibatalkan.");
  const result = transaction((db) => {
    const created = db.prepare("INSERT INTO messages (conversation_id,sender_user_id,sender_role,text,created_at) VALUES (?,?,?,?,?)").run(id, user.id, role, text, nowIso());
    const messageId = Number(created.lastInsertRowid);
    db.prepare("INSERT INTO conversation_reads (conversation_id,user_id,last_read_id) VALUES (?,?,?) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_read_id=MAX(last_read_id, excluded.last_read_id)").run(id, user.id, messageId);
    return messageId;
  });
  const recipients = role === "user" ? consultantRecipients(conversation.consultant_id) : [conversation.user_id];
  const link = `/konsultasi/${id}`;
  for (const recipient of recipients) {
    if (recipient === user.id) continue;
    // Satu pemberitahuan per percakapan sampai dibaca, agar tidak membanjiri.
    const pending = getDb().prepare("SELECT 1 FROM notifications WHERE user_id=? AND event='chat.message' AND link=? AND read_at IS NULL AND channel='inapp'").get(recipient, link);
    if (!pending) notify({ userId: recipient, event: "chat.message", title: "Pesan baru di ruang konsultasi", body: `${role === "user" ? conversation.contact_name : consultantName(conversation.consultant_id)} mengirim pesan.`, link, email: false });
  }
  return { id: result, senderRole: role, senderName: user.name, text, createdAt: nowIso(), mine: true };
}

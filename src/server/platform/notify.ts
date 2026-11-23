import "server-only";

import { platformConfig } from "@/server/platform/config";
import { getDb, newId, nowIso, row, rows } from "@/server/platform/db";

export type NotificationChannel = "inapp" | "email" | "whatsapp";
export type NotificationRow = { id: string; channel: NotificationChannel; event: string; title: string; body: string; link: string | null; status: string; createdAt: string; readAt: string | null };

export type NotifyInput = { userId: string; event: string; title: string; body: string; link?: string; email?: boolean; whatsapp?: boolean };

// Penyedia pengiriman nyata (Resend Email HTTP API, WhatsApp Gateway HTTP API, atau penyedia kustom).
// Tanpa konfigurasi kunci di .env.local, pesan email/WhatsApp dicatat aman di kotak keluar (status "dicatat").
export type DeliveryProvider = { channel: "email" | "whatsapp"; send: (message: { to: string; title: string; body: string; link: string | null }) => Promise<void> };
const providers = new Map<string, DeliveryProvider>();
export function registerDeliveryProvider(provider: DeliveryProvider) { providers.set(provider.channel, provider); }
export function clearDeliveryProviders() { providers.clear(); }

function envDeliveryProvider(channel: "email" | "whatsapp"): DeliveryProvider | undefined {
  const cfg = platformConfig();
  const baseUrl = (cfg.SITE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
  if (channel === "email" && cfg.RESEND_API_KEY && cfg.EMAIL_FROM) {
    const apiKey = cfg.RESEND_API_KEY;
    const from = cfg.EMAIL_FROM;
    return {
      channel: "email",
      async send({ to, title, body, link }) {
        const fullText = link ? `${body}\n\nBuka tautan: ${baseUrl}${link}` : body;
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ from, to: [to], subject: `[Konsulara] ${title}`, text: fullText }),
        });
        if (!response.ok) throw new Error(`Resend HTTP ${response.status}`);
      },
    };
  }
  if (channel === "whatsapp" && cfg.WHATSAPP_API_URL && cfg.WHATSAPP_API_TOKEN) {
    const url = cfg.WHATSAPP_API_URL;
    const token = cfg.WHATSAPP_API_TOKEN;
    return {
      channel: "whatsapp",
      async send({ to, title, body, link }) {
        if (!to) throw new Error("Nomor telepon kosong");
        const message = `*${title}*\n${body}${link ? `\n${baseUrl}${link}` : ""}`;
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: token },
          body: JSON.stringify({ target: to, to, message }),
        });
        if (!response.ok) throw new Error(`WhatsApp HTTP ${response.status}`);
      },
    };
  }
  return undefined;
}

function getDeliveryProvider(channel: "email" | "whatsapp"): DeliveryProvider | undefined {
  return providers.get(channel) ?? envDeliveryProvider(channel);
}

export function hasDeliveryProvider(channel: "email" | "whatsapp"): boolean {
  return getDeliveryProvider(channel) !== undefined;
}

export function notify(input: NotifyInput): void {
  const db = getDb();
  const user = row<{ email: string; phone: string | null; status: string }>(db.prepare("SELECT email, phone, status FROM users WHERE id=?").get(input.userId));
  if (!user || user.status === "deleted") return;
  const insert = db.prepare("INSERT INTO notifications (id,user_id,channel,event,title,body,link,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)");
  const now = nowIso();
  const link = input.link ?? null;
  insert.run(newId(), input.userId, "inapp", input.event, input.title, input.body, link, "terkirim", now);
  if (input.email !== false) insert.run(newId(), input.userId, "email", input.event, input.title, input.body, link, "dicatat", now);
  if (input.whatsapp && user.phone) insert.run(newId(), input.userId, "whatsapp", input.event, input.title, input.body, link, "dicatat", now);
  if (envDeliveryProvider("email") || envDeliveryProvider("whatsapp")) {
    void dispatchPending(5).catch(() => undefined);
  }
}

export function unreadCount(userId: string): number {
  return Number((getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND channel='inapp' AND read_at IS NULL").get(userId) as { n: number }).n);
}

export function listNotifications(userId: string, limit = 50): NotificationRow[] {
  return rows<Record<string, unknown>>(getDb().prepare(
    "SELECT id,channel,event,title,body,link,status,created_at,read_at FROM notifications WHERE user_id=? AND channel='inapp' ORDER BY created_at DESC, rowid DESC LIMIT ?",
  ).all(userId, limit)).map((item) => ({
    id: String(item.id), channel: "inapp" as const, event: String(item.event), title: String(item.title), body: String(item.body),
    link: (item.link as string | null) ?? null, status: String(item.status), createdAt: String(item.created_at), readAt: (item.read_at as string | null) ?? null,
  }));
}

export function markRead(userId: string, id: string | "all"): number {
  const db = getDb();
  const result = id === "all"
    ? db.prepare("UPDATE notifications SET read_at=? WHERE user_id=? AND channel='inapp' AND read_at IS NULL").run(nowIso(), userId)
    : db.prepare("UPDATE notifications SET read_at=? WHERE user_id=? AND id=? AND channel='inapp' AND read_at IS NULL").run(nowIso(), userId, id);
  return Number(result.changes);
}

export type OutboxRow = { id: string; userEmail: string; channel: string; event: string; title: string; status: string; createdAt: string };

export function listOutbox(limit = 100): OutboxRow[] {
  return rows<Record<string, unknown>>(getDb().prepare(
    "SELECT n.id, u.email, n.channel, n.event, n.title, n.status, n.created_at FROM notifications n JOIN users u ON u.id=n.user_id WHERE n.channel IN ('email','whatsapp') ORDER BY n.created_at DESC, n.rowid DESC LIMIT ?",
  ).all(limit)).map((item) => ({
    id: String(item.id), userEmail: String(item.email), channel: String(item.channel), event: String(item.event), title: String(item.title), status: String(item.status), createdAt: String(item.created_at),
  }));
}

// Mengirim pesan berstatus "dicatat" atau "gagal" lewat penyedia yang terdaftar. Tanpa penyedia, tidak ada yang berubah.
export async function dispatchPending(limit = 50, includeFailed = false): Promise<{ sent: number; failed: number }> {
  const db = getDb();
  let sent = 0, failed = 0;
  const statuses = includeFailed ? "('dicatat','gagal')" : "('dicatat')";
  const pending = rows<Record<string, unknown>>(db.prepare(
    `SELECT n.id,n.channel,n.title,n.body,n.link,u.email,u.phone FROM notifications n JOIN users u ON u.id=n.user_id WHERE n.status IN ${statuses} AND n.channel IN ('email','whatsapp') ORDER BY n.created_at LIMIT ?`,
  ).all(limit));
  for (const item of pending) {
    const ch = String(item.channel) as "email" | "whatsapp";
    const provider = getDeliveryProvider(ch);
    if (!provider) continue;
    const to = ch === "email" ? String(item.email) : String(item.phone ?? "");
    try {
      await provider.send({ to, title: String(item.title), body: String(item.body), link: (item.link as string | null) ?? null });
      db.prepare("UPDATE notifications SET status='terkirim' WHERE id=?").run(String(item.id));
      sent += 1;
    } catch {
      db.prepare("UPDATE notifications SET status='gagal' WHERE id=?").run(String(item.id));
      failed += 1;
    }
  }
  return { sent, failed };
}

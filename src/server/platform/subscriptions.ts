import "server-only";

import { apiLimiter } from "@/server/http/rate-limit";
import type { SessionUser } from "@/server/platform/auth";
import { audit, getDb, newId, nowIso, row, transaction } from "@/server/platform/db";
import { conflict, forbidden, notFound, PlatformError } from "@/server/platform/errors";
import { cancelUnpaidInvoice, createInvoice, expireStale, invoiceFor, type InvoiceView } from "@/server/platform/invoices";

export const SUBSCRIPTION_PRICE_IDR = 49000;
export const SUBSCRIPTION_DAYS = 30;
export const SUBSCRIPTION_SHOP_DISCOUNT = 0.1;

export type SubscriptionStatus = "menunggu_pembayaran" | "aktif" | "kedaluwarsa" | "dibatalkan";

type SubscriptionRow = {
  id: string;
  user_id: string;
  plan_code: string;
  price_idr: number;
  status: SubscriptionStatus;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SubscriptionView = {
  id: string;
  planCode: string;
  priceIdr: number;
  status: SubscriptionStatus;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  invoice: InvoiceView | null;
};

function toView(value: SubscriptionRow): SubscriptionView {
  return {
    id: value.id,
    planCode: value.plan_code,
    priceIdr: value.price_idr,
    status: value.status,
    startsAt: value.starts_at,
    endsAt: value.ends_at,
    createdAt: value.created_at,
    invoice: invoiceFor("subscription", value.id),
  };
}

export function hasActiveSubscription(userId: string, now = new Date()): boolean {
  expireStale(now);
  const found = getDb()
    .prepare("SELECT 1 FROM subscriptions WHERE user_id=? AND status='aktif' AND (ends_at IS NULL OR ends_at > ?) LIMIT 1")
    .get(userId, now.toISOString());
  return Boolean(found);
}

export function getMySubscription(user: SessionUser): SubscriptionView | null {
  expireStale();
  const current = row<SubscriptionRow>(
    getDb()
      .prepare("SELECT * FROM subscriptions WHERE user_id=? ORDER BY CASE status WHEN 'aktif' THEN 0 WHEN 'menunggu_pembayaran' THEN 1 ELSE 2 END, created_at DESC LIMIT 1")
      .get(user.id),
  );
  return current ? toView(current) : null;
}

export function startSubscription(user: SessionUser, now = new Date()): SubscriptionView {
  if (user.role === "admin") throw forbidden("Akun admin tidak dapat berlangganan Konsulara Plus.");
  try { apiLimiter.consume(`subscription:${user.id}`, 6, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak percobaan langganan dalam satu jam.", 600); }
  expireStale(now);

  const active = row<SubscriptionRow>(
    getDb().prepare("SELECT * FROM subscriptions WHERE user_id=? AND status='aktif' LIMIT 1").get(user.id),
  );
  if (active) throw conflict("Langganan Konsulara Plus milikmu sudah aktif.");

  // Jika sudah ada tagihan langganan yang menunggu pembayaran, arahkan ke invoice yang sama agar tidak ganda.
  const pending = row<SubscriptionRow>(
    getDb().prepare("SELECT * FROM subscriptions WHERE user_id=? AND status='menunggu_pembayaran' ORDER BY created_at DESC LIMIT 1").get(user.id),
  );
  if (pending) return toView(pending);

  const id = `sub-${newId()}`;
  const stamp = now.toISOString();
  transaction((db) => {
    db.prepare(
      "INSERT INTO subscriptions (id,user_id,plan_code,price_idr,status,created_at,updated_at) VALUES (?,?,'konsulara_plus',?,'menunggu_pembayaran',?,?)",
    ).run(id, user.id, SUBSCRIPTION_PRICE_IDR, stamp, stamp);
    createInvoice(
      db,
      {
        userId: user.id,
        kind: "subscription",
        refId: id,
        amountIdr: SUBSCRIPTION_PRICE_IDR,
        description: "Langganan Konsulara Plus (30 hari: prioritas jadwal & diskon 10% Toko Konsulara)",
      },
      now,
    );
    audit(user.id, "subscription.create", id, String(SUBSCRIPTION_PRICE_IDR));
  });
  return toView(row<SubscriptionRow>(getDb().prepare("SELECT * FROM subscriptions WHERE id=?").get(id))!);
}

export function cancelMySubscription(user: SessionUser, id: string): SubscriptionView {
  expireStale();
  const found = row<SubscriptionRow>(getDb().prepare("SELECT * FROM subscriptions WHERE id=?").get(id));
  if (!found) throw notFound("Langganan");
  if (found.user_id !== user.id) throw forbidden();
  if (found.status !== "menunggu_pembayaran") {
    throw conflict("Hanya pengajuan langganan yang belum dibayar yang dapat dibatalkan di sini.");
  }
  transaction((db) => {
    db.prepare("UPDATE subscriptions SET status='dibatalkan', updated_at=? WHERE id=?").run(nowIso(), id);
    cancelUnpaidInvoice(db, "subscription", id);
    audit(user.id, "subscription.cancel", id);
  });
  return toView(row<SubscriptionRow>(getDb().prepare("SELECT * FROM subscriptions WHERE id=?").get(id))!);
}

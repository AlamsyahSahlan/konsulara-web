import "server-only";
import { z } from "zod";

import { apiLimiter } from "@/server/http/rate-limit";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { conflict, forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { getRecord } from "@/server/platform/consultants";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";

export const reviewSchema = z.strictObject({
  rating: z.number().int().min(1, "Beri bintang 1 sampai 5.").max(5, "Beri bintang 1 sampai 5."),
  text: z.string().trim().min(10, "Ulasan minimal 10 karakter.").max(500, "Ulasan maksimal 500 karakter."),
});

export type ReviewView = { id: string; rating: number; text: string; name: string; createdAt: string };

export function createReview(user: SessionUser, bookingId: string, input: z.infer<typeof reviewSchema>): ReviewView {
  try { apiLimiter.consume(`review:${user.id}`, 10, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak ulasan dalam satu jam.", 600); }
  const booking = row<{ id: string; user_id: string; consultant_id: string; status: string; contact_name: string }>(getDb().prepare("SELECT id,user_id,consultant_id,status,contact_name FROM bookings WHERE id=?").get(bookingId));
  if (!booking) throw notFound("Janji");
  if (booking.user_id !== user.id) throw forbidden("Hanya pemesan sesi yang dapat memberi ulasan.");
  if (booking.status !== "selesai") throw conflict("Ulasan hanya dapat diberikan setelah sesi selesai.");
  const consultant = getRecord(booking.consultant_id);
  if (!consultant) throw invalid("Profil contoh tidak menerima ulasan.");
  const id = newId();
  try {
    transaction((db) => {
      db.prepare("INSERT INTO reviews (id,booking_id,user_id,consultant_id,rating,text,created_at) VALUES (?,?,?,?,?,?,?)").run(id, bookingId, user.id, consultant.id, input.rating, input.text, nowIso());
      audit(user.id, "review.create", id, consultant.id);
    });
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: reviews\.booking_id/.test(error.message)) throw conflict("Kamu sudah memberi ulasan untuk sesi ini.");
    throw error;
  }
  notify({ userId: consultant.ownerUserId, event: "review.new", title: "Ulasan baru", body: `${booking.contact_name} memberi ${input.rating} bintang.`, link: "/portal-konsultan", email: false });
  return { id, rating: input.rating, text: input.text, name: booking.contact_name, createdAt: nowIso() };
}

export function listReviews(consultantId: string, limit = 30): ReviewView[] {
  return rows<{ id: string; rating: number; text: string; created_at: string; contact_name: string }>(getDb().prepare(
    "SELECT r.id, r.rating, r.text, r.created_at, b.contact_name FROM reviews r JOIN bookings b ON b.id=r.booking_id WHERE r.consultant_id=? AND r.hidden=0 ORDER BY r.created_at DESC LIMIT ?",
  ).all(consultantId, limit)).map((item) => ({ id: item.id, rating: item.rating, text: item.text, name: item.contact_name, createdAt: item.created_at }));
}

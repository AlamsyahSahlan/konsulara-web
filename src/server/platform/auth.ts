import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { apiLimiter, RateLimitError } from "@/server/http/rate-limit";
import { platformConfig } from "@/server/platform/config";
import { audit, ensurePlatformReady, getDb, newId, nowIso, row, transaction } from "@/server/platform/db";
import { conflict, invalid, PlatformError } from "@/server/platform/errors";
import { hasDeliveryProvider, notify } from "@/server/platform/notify";
import { deleteObject } from "@/server/platform/object-storage";
import { checkPasswordPolicy, hashPassword, verifyAgainstDummy, verifyPassword } from "@/server/platform/password";
import { cancelUnpaidInvoice, expireStale } from "@/server/platform/invoices";

export const SESSION_COOKIE = "konsulara_session";
export type Role = "pebisnis" | "konsultan" | "admin";

export type SessionUser = { id: string; email: string; name: string; phone: string | null; role: Role; createdAt: string };

type UserRow = { id: string; email: string; name: string; phone: string | null; password_hash: string; role: Role; status: string; created_at: string };

const toUser = (value: UserRow): SessionUser => ({ id: value.id, email: value.email, name: value.name, phone: value.phone, role: value.role, createdAt: value.created_at });

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Format email tidak valid.").max(120, "Email maksimal 120 karakter."));
export const phoneSchema = z.string().trim().transform((value) => value.replace(/[\s-]/g, ""))
  .refine((value) => value === "" || /^(\+62|62|0)8\d{7,12}$/.test(value), "Nomor HP harus berformat Indonesia, misalnya 0812xxxxxxx.");

export const registerSchema = z.strictObject({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60, "Nama maksimal 60 karakter."),
  email: emailSchema,
  phone: phoneSchema.optional(),
  password: z.string().max(128, "Kata sandi maksimal 128 karakter."),
  role: z.enum(["pebisnis", "konsultan"]),
}).superRefine((input, ctx) => {
  if (input.role === "konsultan" && !input.phone) {
    ctx.addIssue({
      code: "custom",
      path: ["phone"],
      message: "Nomor telepon genggam (HP) aktif wajib diisi untuk akun konsultan.",
    });
  }
});
export const loginSchema = z.strictObject({ email: emailSchema, password: z.string().min(1).max(128) });

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function readSessionToken(request: Request): string | null {
  const match = request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([a-f0-9]{64})(?:;|$)`));
  return match?.[1] ?? null;
}

export function sessionCookie(token: string, secure: boolean): string {
  const maxAge = platformConfig().SESSION_DAYS * 86400;
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}
export function clearedCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

function createSession(userId: string): string {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const created = new Date();
  const expires = new Date(created.getTime() + platformConfig().SESSION_DAYS * 86400000);
  db.prepare("INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)").run(hashToken(token), userId, created.toISOString(), expires.toISOString());
  // Batasi jumlah sesi aktif per pengguna dan buang yang kedaluwarsa.
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(created.toISOString());
  db.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 5)").run(userId, userId);
  return token;
}

export function userFromRequest(request: Request): SessionUser | null {
  const token = readSessionToken(request);
  if (!token) return null;
  const found = row<UserRow & { expires_at: string }>(getDb().prepare(
    "SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?",
  ).get(hashToken(token)));
  if (!found || found.status !== "active" || found.expires_at < nowIso()) return null;
  return toUser(found);
}

export async function registerUser(input: z.infer<typeof registerSchema>, ip = "local"): Promise<{ user: SessionUser; token: string }> {
  await ensurePlatformReady();
  try {
    apiLimiter.consume(`register-ip:${ip}`, 15, 3600000);
    apiLimiter.consume("register-global", 120, 3600000);
  } catch (error) {
    if (error instanceof RateLimitError) throw new PlatformError("RATE_LIMITED", error.message, error.retryAfter);
    throw error;
  }
  const policy = checkPasswordPolicy(input.password, input.email);
  if (!policy.ok) throw invalid(policy.message);
  const hash = await hashPassword(input.password);
  const id = newId();
  const phone = input.phone ? input.phone.replace(/^(\+62|62)/, "0") : null;
  return transaction((db) => {
    if (db.prepare("SELECT 1 FROM users WHERE email=?").get(input.email)) throw conflict("Email sudah terdaftar. Silakan masuk.");
    db.prepare("INSERT INTO users (id,email,name,phone,password_hash,role,status,created_at) VALUES (?,?,?,?,?,?,?,?)")
      .run(id, input.email, input.name, phone, hash, input.role, "active", nowIso());
    audit(id, "user.register", id, input.role);
    const user = row<UserRow>(db.prepare("SELECT * FROM users WHERE id=?").get(id))!;
    return { user: toUser(user), token: createSession(id) };
  });
}

export async function loginUser(input: z.infer<typeof loginSchema>, ip = "local"): Promise<{ user: SessionUser; token: string }> {
  await ensurePlatformReady();
  const attemptKey = `login:${ip}:${input.email}`;
  try {
    apiLimiter.consume(attemptKey, 8, 15 * 60000);
    apiLimiter.consume(`login-ip:${ip}`, 25, 15 * 60000);
    apiLimiter.consume("login-global", 300, 60000);
  } catch (error) {
    if (error instanceof RateLimitError) throw new PlatformError("RATE_LIMITED", "Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.", error.retryAfter);
    throw error;
  }
  const found = row<UserRow>(getDb().prepare("SELECT * FROM users WHERE email=?").get(input.email));
  const generic = new PlatformError("UNAUTHENTICATED", "Email atau kata sandi salah.");
  if (!found || found.status === "deleted") { await verifyAgainstDummy(input.password); throw generic; }
  if (!(await verifyPassword(input.password, found.password_hash))) throw generic;
  if (found.status !== "active") throw new PlatformError("FORBIDDEN", "Akun ini ditangguhkan. Hubungi admin bila menurutmu ini keliru.");
  apiLimiter.reset(attemptKey);
  const db = getDb();
  db.prepare("UPDATE users SET last_login_at=? WHERE id=?").run(nowIso(), found.id);
  audit(found.id, "user.login", found.id);
  return { user: toUser(found), token: createSession(found.id) };
}

export function logoutToken(token: string | null) {
  if (token) getDb().prepare("DELETE FROM sessions WHERE token_hash=?").run(hashToken(token));
}

export const changePasswordSchema = z.strictObject({ currentPassword: z.string().min(1).max(128), newPassword: z.string().max(128) });

export async function changePassword(user: SessionUser, currentToken: string | null, input: z.infer<typeof changePasswordSchema>): Promise<string> {
  const found = row<UserRow>(getDb().prepare("SELECT * FROM users WHERE id=?").get(user.id));
  if (!found || !(await verifyPassword(input.currentPassword, found.password_hash))) throw new PlatformError("UNAUTHENTICATED", "Kata sandi saat ini salah.");
  const policy = checkPasswordPolicy(input.newPassword, user.email);
  if (!policy.ok) throw invalid(policy.message);
  if (input.newPassword === input.currentPassword) throw invalid("Kata sandi baru harus berbeda dari yang lama.");
  const hash = await hashPassword(input.newPassword);
  return transaction((db) => {
    db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(hash, user.id);
    // Cabut semua sesi lain lalu terbitkan sesi baru agar sesi yang mungkin dicuri tidak berlaku lagi.
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
    audit(user.id, "user.password_changed", user.id);
    void currentToken;
    return createSession(user.id);
  });
}

export const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60, "Nama maksimal 60 karakter."),
  phone: phoneSchema.optional(),
});

export function updateProfile(user: SessionUser, input: z.infer<typeof updateProfileSchema>): SessionUser {
  const phone = input.phone ? input.phone.replace(/^(\+62|62)/, "0") : null;
  if (user.role === "konsultan" && !phone) {
    throw invalid("Nomor telepon genggam (HP) aktif wajib diisi untuk akun konsultan.");
  }
  getDb().prepare("UPDATE users SET name=?, phone=? WHERE id=?").run(input.name, phone, user.id);
  return { ...user, name: input.name, phone };
}

// Menghapus akun dengan menganonimkan data pribadi. Riwayat transaksi tetap ada tanpa identitas agar pihak lain tidak kehilangan catatan.
export async function deleteAccount(user: SessionUser, password: string): Promise<void> {
  const found = row<UserRow>(getDb().prepare("SELECT * FROM users WHERE id=?").get(user.id));
  if (!found || !(await verifyPassword(password, found.password_hash))) throw new PlatformError("UNAUTHENTICATED", "Kata sandi salah.");
  if (found.role === "admin") throw new PlatformError("FORBIDDEN", "Akun admin tidak dapat dihapus lewat halaman ini.");
  expireStale();
  const randomHash = await hashPassword(randomBytes(24).toString("hex") + "a1");
  const keysToDelete: string[] = [];
  transaction((db) => {
    const active = db.prepare(`SELECT 1 FROM bookings WHERE status IN ('menunggu_pembayaran','menunggu','dikonfirmasi')
      AND (user_id=? OR consultant_id IN (SELECT id FROM consultants WHERE owner_user_id=?))
      UNION ALL SELECT 1 FROM orders WHERE status IN ('menunggu_pembayaran','menunggu','diproses')
      AND (user_id=? OR consultant_id IN (SELECT id FROM consultants WHERE owner_user_id=?))
      UNION ALL SELECT 1 FROM product_orders WHERE user_id=? AND status IN ('menunggu_pembayaran','diproses','dikirim') LIMIT 1`)
      .get(user.id, user.id, user.id, user.id, user.id);
    if (active) throw conflict("Selesaikan atau batalkan semua janji dan pesanan aktif sebelum menutup akun. Hubungi admin bila perlu bantuan.");
    for (const item of db.prepare("SELECT photo_storage_key FROM consultants WHERE owner_user_id=? AND photo_storage_key IS NOT NULL").all(user.id) as { photo_storage_key: string }[]) {
      keysToDelete.push(item.photo_storage_key);
    }
    for (const item of db.prepare("SELECT storage_key FROM consultant_documents WHERE consultant_id IN (SELECT id FROM consultants WHERE owner_user_id=?) AND storage_key IS NOT NULL").all(user.id) as { storage_key: string }[]) {
      keysToDelete.push(item.storage_key);
    }
    db.prepare("UPDATE users SET email=?, name='Pengguna terhapus', phone=NULL, password_hash=?, status='deleted' WHERE id=?").run(`terhapus-${user.id}@invalid.local`, randomHash, user.id);
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
    db.prepare("DELETE FROM notifications WHERE user_id=?").run(user.id);
    db.prepare("UPDATE bookings SET contact_name='Pengguna terhapus', topic='(dihapus oleh pengguna)' WHERE user_id=?").run(user.id);
    db.prepare("UPDATE orders SET contact_name='Pengguna terhapus', notes='(dihapus oleh pengguna)' WHERE user_id=?").run(user.id);
    db.prepare("UPDATE product_orders SET contact_name='Pengguna terhapus', phone='', address='' WHERE user_id=?").run(user.id);
    db.prepare("UPDATE questions SET asked_by='Pengguna terhapus', body='(dihapus oleh pengguna)', hidden=1 WHERE user_id=?").run(user.id);
    db.prepare("UPDATE messages SET text='(dihapus oleh pengguna)' WHERE sender_user_id=?").run(user.id);
    db.prepare(`UPDATE consultants SET archived_at=COALESCE(archived_at,?), archive_reason='Pemilik menutup akun',
      name='Konsultan terhapus', bio='Profil ditutup oleh pemilik', credentials_note='', profile_url=NULL, photo=NULL, photo_mime=NULL, photo_storage_key=NULL, updated_at=?
      WHERE owner_user_id=?`).run(nowIso(), nowIso(), user.id);
    db.prepare("DELETE FROM consultant_documents WHERE consultant_id IN (SELECT id FROM consultants WHERE owner_user_id=?)").run(user.id);
    db.prepare(`UPDATE consultant_settings SET pause_note='', intake_prompt='', legal_name='', identity_number_masked='',
      bank_name='', bank_account_number='', bank_account_holder='', updated_at=?
      WHERE consultant_id IN (SELECT id FROM consultants WHERE owner_user_id=?)`).run(nowIso(), user.id);
    for (const sub of db.prepare("SELECT id FROM subscriptions WHERE user_id=? AND status='menunggu_pembayaran'").all(user.id) as { id: string }[]) {
      cancelUnpaidInvoice(db, "subscription", sub.id);
    }
    db.prepare("UPDATE subscriptions SET status='dibatalkan', updated_at=? WHERE user_id=? AND status IN ('menunggu_pembayaran','aktif')").run(nowIso(), user.id);
    audit(user.id, "user.delete_account", user.id);
  });
  for (const key of keysToDelete) {
    await deleteObject(key).catch(() => undefined);
  }
}

export const forgotPasswordSchema = z.strictObject({ email: emailSchema });
export const resetPasswordSchema = z.strictObject({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, "Kode pemulihan harus tepat 6 angka."),
  newPassword: z.string().max(128, "Kata sandi maksimal 128 karakter."),
});

const RESET_EXPIRE_MINUTES = 15;

export async function requestPasswordReset(
  input: z.infer<typeof forgotPasswordSchema>,
  ip = "local",
): Promise<{ ok: true; expiresMinutes: number; simulatedCode: string | null }> {
  await ensurePlatformReady();
  try {
    apiLimiter.consume(`reset-req:${ip}:${input.email}`, 5, 15 * 60000);
    apiLimiter.consume(`reset-ip:${ip}`, 15, 15 * 60000);
  } catch (error) {
    if (error instanceof RateLimitError) throw new PlatformError("RATE_LIMITED", "Terlalu banyak permintaan kode pemulihan. Tunggu beberapa menit.", error.retryAfter);
    throw error;
  }
  const found = row<UserRow>(getDb().prepare("SELECT * FROM users WHERE email=?").get(input.email));
  const code = String(randomInt(100000, 1000000));
  const simulated = !hasDeliveryProvider("email") && process.env.NODE_ENV !== "production";

  if (!found || found.status !== "active") {
    await verifyAgainstDummy(code);
    return { ok: true, expiresMinutes: RESET_EXPIRE_MINUTES, simulatedCode: null };
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_EXPIRE_MINUTES * 60000).toISOString();
  const codeHash = hashToken(`${found.id}:${code}`);
  transaction((db) => {
    db.prepare("UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL").run(now.toISOString(), found.id);
    db.prepare("INSERT INTO password_resets (id,user_id,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)")
      .run(newId(), found.id, codeHash, expiresAt, now.toISOString());
    audit(found.id, "user.password_reset_requested", found.id);
  });
  notify({
    userId: found.id,
    event: "auth.password_reset",
    title: "Kode pemulihan kata sandi Konsulara",
    body: `Gunakan kode 6 angka ${code} untuk mengatur ulang kata sandimu. Berlaku ${RESET_EXPIRE_MINUTES} menit. Abaikan jika bukan kamu.`,
    link: "/lupa-sandi",
  });
  return { ok: true, expiresMinutes: RESET_EXPIRE_MINUTES, simulatedCode: simulated ? code : null };
}

export async function confirmPasswordReset(
  input: z.infer<typeof resetPasswordSchema>,
  ip = "local",
): Promise<void> {
  await ensurePlatformReady();
  try {
    apiLimiter.consume(`reset-confirm:${ip}:${input.email}`, 8, 15 * 60000);
  } catch (error) {
    if (error instanceof RateLimitError) throw new PlatformError("RATE_LIMITED", "Terlalu banyak percobaan kode pemulihan. Tunggu beberapa menit.", error.retryAfter);
    throw error;
  }
  const policy = checkPasswordPolicy(input.newPassword, input.email);
  if (!policy.ok) throw invalid(policy.message);

  const found = row<UserRow>(getDb().prepare("SELECT * FROM users WHERE email=?").get(input.email));
  const generic = invalid("Kode pemulihan salah atau sudah kedaluwarsa. Minta kode baru.");
  if (!found || found.status !== "active") {
    await verifyAgainstDummy(input.newPassword);
    throw generic;
  }

  const now = nowIso();
  const activeReset = row<{ id: string; code_hash: string }>(
    getDb()
      .prepare("SELECT id, code_hash FROM password_resets WHERE user_id=? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1")
      .get(found.id, now),
  );
  if (!activeReset) {
    await verifyAgainstDummy(input.newPassword);
    throw generic;
  }

  const expected = Buffer.from(activeReset.code_hash, "hex");
  const actual = Buffer.from(hashToken(`${found.id}:${input.code}`), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw generic;
  }

  const newHash = await hashPassword(input.newPassword);
  transaction((db) => {
    db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(newHash, found.id);
    db.prepare("UPDATE password_resets SET used_at=? WHERE id=?").run(now, activeReset.id);
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(found.id);
    audit(found.id, "user.password_reset_completed", found.id);
  });
  apiLimiter.reset(`login:${ip}:${input.email}`);
  notify({
    userId: found.id,
    event: "auth.password_changed",
    title: "Kata sandi berhasil diatur ulang",
    body: "Kata sandi akunmu baru saja diatur ulang dan seluruh sesi lama telah dikeluarkan.",
    link: "/akun",
  });
}

export function findUserById(id: string): SessionUser | undefined {
  const found = row<UserRow>(getDb().prepare("SELECT * FROM users WHERE id=?").get(id));
  return found ? toUser(found) : undefined;
}

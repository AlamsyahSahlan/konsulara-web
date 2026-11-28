import { describe, expect, it, vi } from "vitest";

// Di luar konteks permintaan Next.js, connection() tidak tersedia.
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { POST as changePassword } from "@/app/api/auth/password/route";
import { POST as forgotPassword } from "@/app/api/auth/forgot-password/route";
import { POST as resetPassword } from "@/app/api/auth/reset-password/route";
import { DELETE as removeAccount, PATCH as patchAccount } from "@/app/api/auth/account/route";
import { platformConfig } from "@/server/platform/config";
import { loginUser } from "@/server/platform/auth";
import { getDb } from "@/server/platform/db";
import { checkPasswordPolicy, hashPassword, verifyPassword } from "@/server/platform/password";
import { ADMIN, PASSWORD, TestClient, uniqueEmail, withFreshPlatform } from "./platform-fixture";

withFreshPlatform();

const signup = (client: TestClient, overrides: Record<string, unknown> = {}) =>
  client.call(register, "POST", "/api/auth/register", { name: "Budi Contoh", email: uniqueEmail(), password: PASSWORD, role: "pebisnis", ...overrides });

describe("konfigurasi dan basis data", () => {
  it("membuat file platform.sqlite bermigrasi dan konsisten saat dibuka ulang", () => {
    const file = join(platformConfig().dataDir, "platform.sqlite");
    const db = getDb();
    expect((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version).toBe(10);
    expect((db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number }).foreign_keys).toBe(1);
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((item) => item.name);
    for (const table of ["users", "sessions", "consultants", "bookings", "invoices", "orders", "questions", "answers", "conversations", "messages", "reviews", "notifications", "reports", "articles", "audit_log", "product_orders", "product_order_items", "product_digital_files", "consultant_settings", "consultant_documents", "escrow_holds", "consultant_payouts", "booking_details", "order_deliverables", "subscriptions", "password_resets"]) expect(tables).toContain(table);
    expect(getDb()).toBe(db);
    const reader = new DatabaseSync(file, { readOnly: true });
    expect(reader.prepare("SELECT COUNT(*) AS n FROM users").get()).toBeTruthy();
    reader.close();
  });

  it("konfigurasi menolak nilai tidak valid dan memakai nilai bawaan", () => {
    expect(platformConfig({ PAYMENT_MODE: "simulated" }).PAYMENT_MODE).toBe("simulated");
    expect(() => platformConfig({ PAYMENT_MODE: "nyata" })).toThrow();
    expect(() => platformConfig({ ADMIN_EMAIL: "bukan-email" })).toThrow();
    expect(() => platformConfig({ ADMIN_PASSWORD: "pendek" })).toThrow();
    expect(platformConfig({}).SESSION_DAYS).toBe(14);
    expect(platformConfig({}).BOOKING_PAYMENT_MINUTES).toBe(60);
    expect(platformConfig({ PLATFORM_DATA_DIR: "X" }).dataDir).toBe("X");
  });
});

describe("kata sandi", () => {
  it("hash berbeda tiap kali, dapat diverifikasi, dan menolak format rusak", async () => {
    const a = await hashPassword("RahasiaKu12345");
    const b = await hashPassword("RahasiaKu12345");
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$16384$8$1$")).toBe(true);
    expect(await verifyPassword("RahasiaKu12345", a)).toBe(true);
    expect(await verifyPassword("rahasiaku12345", a)).toBe(false);
    expect(await verifyPassword("x", "bukan-hash")).toBe(false);
    expect(await verifyPassword("x", "scrypt$99999999999$8$1$AA==$AA==")).toBe(false);
    expect(await verifyPassword("x", "scrypt$16384$8$1$AA==$")).toBe(false);
  });

  it("kebijakan: panjang, huruf dan angka, serta bukan bagian email", () => {
    expect(checkPasswordPolicy("pendek1", "a@b.co")).toMatchObject({ ok: false });
    expect(checkPasswordPolicy("hanyahurufsaja", "a@b.co")).toMatchObject({ ok: false });
    expect(checkPasswordPolicy("1234567890123", "a@b.co")).toMatchObject({ ok: false });
    expect(checkPasswordPolicy("x".repeat(129) + "1", "a@b.co")).toMatchObject({ ok: false });
    expect(checkPasswordPolicy("budisantoso12345", "budisantoso@b.co")).toMatchObject({ ok: false });
    expect(checkPasswordPolicy("KataSandi12345", "budisantoso@b.co")).toEqual({ ok: true });
  });
});

describe("registrasi dan sesi", () => {
  it("mendaftar, mendapat cookie httpOnly, dan dikenali di /api/auth/me", async () => {
    const client = new TestClient();
    const created = await signup(client, { name: "  Budi Contoh ", email: "  BUDI@Contoh.TEST ", phone: "0812-3456-7890" });
    expect(created.status).toBe(201);
    expect(created.json.user).toMatchObject({ name: "Budi Contoh", email: "budi@contoh.test", role: "pebisnis", phone: "081234567890" });
    expect(JSON.stringify(created.json)).not.toContain("password");
    const cookie = created.headers.getSetCookie()[0];
    expect(cookie).toMatch(/^konsulara_session=[a-f0-9]{64};/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).not.toContain("Secure");
    const session = await client.call(me, "GET", "/api/auth/me");
    expect(session.json.user.email).toBe("budi@contoh.test");
    expect(session.json.unread).toBe(0);
    expect(session.headers.get("cache-control")).toContain("no-store");
  });

  it("token sesi disimpan sebagai hash, bukan teks asli", async () => {
    const client = new TestClient();
    await signup(client);
    const token = client.cookie!.split("=")[1];
    const stored = (getDb().prepare("SELECT token_hash FROM sessions").all() as { token_hash: string }[]).map((item) => item.token_hash);
    expect(stored).toHaveLength(1);
    expect(stored[0]).not.toBe(token);
    expect(stored[0]).toMatch(/^[a-f0-9]{64}$/);
  });

  it("menolak email ganda, kata sandi lemah, peran admin, dan field tambahan", async () => {
    const client = new TestClient();
    const email = uniqueEmail();
    expect((await signup(client, { email })).status).toBe(201);
    expect(await signup(new TestClient(), { email: email.toUpperCase() })).toMatchObject({ status: 409 });
    expect(await signup(new TestClient(), { password: "pendek1" })).toMatchObject({ status: 422 });
    expect(await signup(new TestClient(), { role: "admin" })).toMatchObject({ status: 422 });
    expect(await signup(new TestClient(), { isAdmin: true })).toMatchObject({ status: 422 });
    expect(await signup(new TestClient(), { email: "bukan-email" })).toMatchObject({ status: 422 });
    expect((await signup(new TestClient(), { phone: "12345" })).json.error.message).toContain("Nomor HP");
    expect((await signup(new TestClient(), { name: "A" })).status).toBe(422);
  });

  it("mewajibkan nomor HP aktif khusus untuk pendaftaran dan pembaruan akun konsultan", async () => {
    const missingPhone = await signup(new TestClient(), { role: "konsultan" });
    expect(missingPhone.status).toBe(422);
    expect(missingPhone.json.error.message).toContain("wajib");

    const consultant = new TestClient();
    const ok = await signup(consultant, { role: "konsultan", phone: "081234567890" });
    expect(ok.status).toBe(201);
    expect(ok.json.user.phone).toBe("081234567890");

    const clearPhone = await consultant.call(patchAccount, "PATCH", "/api/auth/account", { name: "Konsultan Aktif", phone: "" });
    expect(clearPhone.status).toBe(422);
    expect(clearPhone.json.error.message).toContain("wajib");
  });

  it("registrasi menolak permintaan lintas-origin, tanpa Origin, dan media type salah", async () => {
    const body = { name: "Budi Contoh", email: uniqueEmail(), password: PASSWORD, role: "pebisnis" };
    expect((await new TestClient().call(register, "POST", "/api/auth/register", body, {}, { origin: "http://evil.example" })).status).toBe(403);
    expect((await new TestClient().call(register, "POST", "/api/auth/register", body, {}, { origin: null })).status).toBe(403);
    expect((await new TestClient().call(register, "POST", "/api/auth/register", body, {}, { contentType: "text/plain" })).status).toBe(415);
    expect((await new TestClient().call(register, "POST", "/api/auth/register", undefined, {}, { raw: "{bukan json" })).status).toBe(400);
  });

  it("logout mencabut sesi dan menghapus cookie", async () => {
    const client = new TestClient();
    await signup(client);
    const cookie = client.cookie;
    const out = await client.call(logout, "POST", "/api/auth/logout");
    expect(out.status).toBe(200);
    expect(out.headers.getSetCookie()[0]).toContain("Max-Age=0");
    expect(client.cookie).toBeNull();
    const replay = new TestClient();
    replay.cookie = cookie;
    expect((await replay.call(me, "GET", "/api/auth/me")).json.user).toBeNull();
  });

  it("cookie palsu atau sesi kedaluwarsa tidak dianggap login", async () => {
    const forged = new TestClient();
    forged.cookie = `konsulara_session=${"a".repeat(64)}`;
    expect((await forged.call(me, "GET", "/api/auth/me")).json.user).toBeNull();
    const client = new TestClient();
    await signup(client);
    getDb().prepare("UPDATE sessions SET expires_at='2000-01-01T00:00:00.000Z'").run();
    expect((await client.call(me, "GET", "/api/auth/me")).json.user).toBeNull();
  });

  it("maksimal lima sesi aktif per pengguna", async () => {
    const email = uniqueEmail();
    await signup(new TestClient(), { email });
    for (let index = 0; index < 6; index += 1) await new TestClient().call(login, "POST", "/api/auth/login", { email, password: PASSWORD });
    expect((getDb().prepare("SELECT COUNT(*) AS n FROM sessions").get() as { n: number }).n).toBe(5);
  });
});

describe("login", () => {
  it("berhasil dengan kata sandi benar dan menyamarkan penyebab kegagalan", async () => {
    const email = uniqueEmail();
    await signup(new TestClient(), { email });
    const client = new TestClient();
    expect((await client.call(login, "POST", "/api/auth/login", { email: email.toUpperCase(), password: PASSWORD })).status).toBe(200);
    const wrong = await new TestClient().call(login, "POST", "/api/auth/login", { email, password: "SalahSalah12345" });
    const unknown = await new TestClient().call(login, "POST", "/api/auth/login", { email: "tidak-ada@contoh.test", password: "SalahSalah12345" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.json.error.message).toBe(unknown.json.error.message);
  });

  it("membatasi percobaan login per IP + email sehingga penyerang dari IP lain tidak mengunci pemilik akun asli", async () => {
    const email = uniqueEmail();
    await signup(new TestClient(), { email });
    let last = 0;
    for (let index = 0; index < 9; index += 1) last = (await new TestClient().call(login, "POST", "/api/auth/login", { email, password: "SalahSalah12345" })).status;
    expect(last).toBe(429);
    const blocked = await new TestClient().call(login, "POST", "/api/auth/login", { email, password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();

    // Pemilik asli dari alamat IP berbeda tetap dapat masuk tanpa ikut terkunci
    const ownerSuccess = await loginUser({ email, password: PASSWORD }, "198.51.100.25");
    expect(ownerSuccess.user.email).toBe(email);
  });

  it("memulihkan kata sandi yang lupa dengan kode 6 angka sekali pakai dan mencabut sesi lama", async () => {
    const email = uniqueEmail();
    const existingSession = new TestClient();
    await signup(existingSession, { email });

    const reqRes = await new TestClient().call(forgotPassword, "POST", "/api/auth/forgot-password", { email });
    expect(reqRes.status).toBe(200);
    const code = reqRes.json.simulatedCode as string;
    expect(code).toMatch(/^\d{6}$/);

    // Kode salah ditolak
    expect((await new TestClient().call(resetPassword, "POST", "/api/auth/reset-password", {
      email, code: "000000", newPassword: "SandiBaruAman99",
    })).status).toBe(422);

    // Kode benar memperbarui sandi dan mencabut sesi lama
    const okRes = await new TestClient().call(resetPassword, "POST", "/api/auth/reset-password", {
      email, code, newPassword: "SandiBaruAman99",
    });
    expect(okRes.status).toBe(200);
    expect((await existingSession.call(me, "GET", "/api/auth/me")).json.user).toBeNull();
    // Kode yang sama tidak dapat dipakai ulang
    expect((await new TestClient().call(resetPassword, "POST", "/api/auth/reset-password", {
      email, code, newPassword: "SandiLainLagi88",
    })).status).toBe(422);
    expect((await new TestClient().call(login, "POST", "/api/auth/login", { email, password: "SandiBaruAman99" })).status).toBe(200);
  });

  it("akun ditangguhkan tidak dapat masuk dan sesi lamanya mati", async () => {
    const email = uniqueEmail();
    const client = new TestClient();
    await signup(client, { email });
    getDb().prepare("UPDATE users SET status='suspended' WHERE email=?").run(email);
    expect((await client.call(me, "GET", "/api/auth/me")).json.user).toBeNull();
    expect((await new TestClient().call(login, "POST", "/api/auth/login", { email, password: PASSWORD })).status).toBe(403);
  });

  it("admin awal dibuat dari konfigurasi dan dapat masuk dengan peran admin", async () => {
    const client = new TestClient();
    const result = await client.call(login, "POST", "/api/auth/login", ADMIN);
    expect(result.status).toBe(200);
    expect(result.json.user.role).toBe("admin");
    expect((getDb().prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin'").get() as { n: number }).n).toBe(1);
    await new TestClient().call(login, "POST", "/api/auth/login", ADMIN);
    expect((getDb().prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin'").get() as { n: number }).n).toBe(1);
  });
});

describe("akun", () => {
  it("memperbarui profil dan memvalidasi masukan", async () => {
    const client = new TestClient();
    await signup(client);
    const updated = await client.call(patchAccount, "PATCH", "/api/auth/account", { name: "Nama Baru", phone: "+6281234567890" });
    expect(updated.json.user).toMatchObject({ name: "Nama Baru", phone: "081234567890" });
    expect((await client.call(patchAccount, "PATCH", "/api/auth/account", { name: "N" })).status).toBe(422);
    expect((await new TestClient().call(patchAccount, "PATCH", "/api/auth/account", { name: "Nama Baru" })).status).toBe(401);
  });

  it("mengganti kata sandi mencabut sesi lain dan mempertahankan sesi ini", async () => {
    const email = uniqueEmail();
    const first = new TestClient();
    await signup(first, { email });
    const second = new TestClient();
    await second.call(login, "POST", "/api/auth/login", { email, password: PASSWORD });
    expect((await first.call(changePassword, "POST", "/api/auth/password", { currentPassword: "SalahSalah12345", newPassword: "PasswordBaru12345" })).status).toBe(401);
    expect((await first.call(changePassword, "POST", "/api/auth/password", { currentPassword: PASSWORD, newPassword: "pendek" })).status).toBe(422);
    expect((await first.call(changePassword, "POST", "/api/auth/password", { currentPassword: PASSWORD, newPassword: PASSWORD })).status).toBe(422);
    expect((await first.call(changePassword, "POST", "/api/auth/password", { currentPassword: PASSWORD, newPassword: "PasswordBaru12345" })).status).toBe(200);
    expect((await first.call(me, "GET", "/api/auth/me")).json.user.email).toBe(email);
    expect((await second.call(me, "GET", "/api/auth/me")).json.user).toBeNull();
    expect((await new TestClient().call(login, "POST", "/api/auth/login", { email, password: PASSWORD })).status).toBe(401);
    expect((await new TestClient().call(login, "POST", "/api/auth/login", { email, password: "PasswordBaru12345" })).status).toBe(200);
  });

  it("menghapus akun menganonimkan data dan mencegah login kembali", async () => {
    const email = uniqueEmail();
    const client = new TestClient();
    const created = await signup(client, { email, phone: "081234567890" });
    const userId = created.json.user.id as string;
    expect((await client.call(removeAccount, "DELETE", "/api/auth/account", { password: "SalahSalah12345" })).status).toBe(401);
    expect((await client.call(removeAccount, "DELETE", "/api/auth/account", { password: PASSWORD })).status).toBe(200);
    const row = getDb().prepare("SELECT email,name,phone,status FROM users WHERE id=?").get(userId) as Record<string, string | null>;
    expect(row.name).toBe("Pengguna terhapus");
    expect(row.email).not.toBe(email);
    expect(row.phone).toBeNull();
    expect(row.status).toBe("deleted");
    expect((await new TestClient().call(login, "POST", "/api/auth/login", { email, password: PASSWORD })).status).toBe(401);
    expect((await signup(new TestClient(), { email })).status).toBe(201);
  });

  it("admin tidak dapat dihapus lewat halaman akun", async () => {
    const client = new TestClient();
    await client.call(login, "POST", "/api/auth/login", ADMIN);
    expect((await client.call(removeAccount, "DELETE", "/api/auth/account", { password: ADMIN.password })).status).toBe(403);
  });
});

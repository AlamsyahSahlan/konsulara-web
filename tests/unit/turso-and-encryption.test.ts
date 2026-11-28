import { describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => undefined }));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as me } from "@/app/api/auth/me/route";
import { PUT as saveProfile } from "@/app/api/consultants/me/route";
import { PUT as savePhoto } from "@/app/api/consultants/me/photo/route";
import { PUT as saveSettings } from "@/app/api/consultants/me/settings/route";
import { POST as uploadDoc } from "@/app/api/consultants/me/documents/route";
import { GET as downloadDoc, DELETE as deleteDoc } from "@/app/api/consultants/me/documents/[docId]/route";
import { GET as publicPhoto } from "@/app/api/consultants/[id]/photo/route";
import { POST as decideConsultant } from "@/app/api/admin/consultants/[id]/route";
import { parseServerEnv } from "@/config/env";
import { clientIp } from "@/server/http/rate-limit";
import { isEncryptedEnvelope, openPrivateBytes, sealPrivateBytes } from "@/server/platform/crypto-envelope";
import { closeDb, getDb } from "@/server/platform/db";
import { decodeTursoValue, encodeTursoArg } from "@/server/platform/turso-client";
import { isAllowedOrigin, isSecureRequest } from "@/server/tasks/http";
import { ADMIN, PASSWORD, TestClient, uniqueEmail } from "./platform-fixture";

const SAMPLE_KTP_PDF = new TextEncoder().encode("%PDF-1.4\nRAHASIA-NIK-3273010101900001\n%%EOF");
const SAMPLE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 1, 2, 3, 4]);

function createMockTursoFetch(remoteDb: DatabaseSync) {
  return vi.fn(async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const auth = new Headers(init?.headers).get("authorization");
    if (auth !== "Bearer token-rahasia-turso-12345") {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    const body = JSON.parse(String(init?.body ?? "{}")) as {
      requests: Array<{ type: "execute"; stmt: { sql: string; args?: Parameters<typeof decodeTursoValue>[0][] } } | { type: "close" }>;
    };
    const results: unknown[] = [];
    for (const req of body.requests) {
      if (req.type === "close") {
        results.push({ type: "ok", response: { type: "close" } });
        continue;
      }
      try {
        const sql = req.stmt.sql;
        const args = (req.stmt.args ?? []).map(decodeTursoValue);
        const trimmed = sql.trim().toUpperCase();
        if (trimmed === "BEGIN" || trimmed === "BEGIN IMMEDIATE" || trimmed === "COMMIT" || trimmed === "ROLLBACK") {
          remoteDb.exec(sql);
          results.push({ type: "ok", response: { type: "execute", result: { cols: [], rows: [], affected_row_count: 0 } } });
        } else if (/^SELECT\b/i.test(trimmed) || (/^PRAGMA\b/i.test(trimmed) && !trimmed.includes("="))) {
          const stmt = remoteDb.prepare(sql);
          const allRows = stmt.all(...args) as Record<string, unknown>[];
          const cols = stmt.columns().map((c) => ({ name: c.name }));
          const encodedRows = allRows.map((r) => cols.map((c) => encodeTursoArg(r[c.name])));
          results.push({
            type: "ok",
            response: { type: "execute", result: { cols, rows: encodedRows, affected_row_count: 0 } },
          });
        } else {
          const stmt = remoteDb.prepare(sql);
          const info = stmt.run(...args);
          results.push({
            type: "ok",
            response: {
              type: "execute",
              result: {
                cols: [],
                rows: [],
                affected_row_count: Number(info.changes),
                last_insert_rowid: String(info.lastInsertRowid),
              },
            },
          });
        }
      } catch (err) {
        results.push({ type: "error", error: { message: err instanceof Error ? err.message : String(err) } });
      }
    }
    return Response.json({ results });
  });
}

describe("enkripsi AES-256-GCM, sinkronisasi awan Turso, dan kompatibilitas Vercel", () => {
  it("mengenkripsi berkas KTP dengan AES-256-GCM dan menolak penyimpanan polos pada server awan", () => {
    expect(() => sealPrivateBytes(SAMPLE_KTP_PDF, { VERCEL: "1" })).toThrow(/DATA_ENCRYPTION_KEY/);

    const env = { VERCEL: "1", DATA_ENCRYPTION_KEY: "kunci-enkripsi-sangat-rahasia-panjang" };
    const sealed = sealPrivateBytes(SAMPLE_KTP_PDF, env);
    expect(isEncryptedEnvelope(sealed)).toBe(true);
    expect(new TextDecoder().decode(sealed)).not.toContain("RAHASIA-NIK");

    // Gagal dibuka bila kunci berbeda
    expect(() => openPrivateBytes(sealed, { DATA_ENCRYPTION_KEY: "kunci-salah-berbeda-123456" })).toThrow();

    // Kembali persis seperti semula dengan kunci yang benar
    const opened = openPrivateBytes(sealed, env);
    expect(opened).toEqual(SAMPLE_KTP_PDF);
  });

  it("menyimpan data ke Turso secara terenkripsi dan memulihkannya utuh saat Vercel cold-start di folder baru", async () => {
    const remoteDb = new DatabaseSync(":memory:");
    const dirA = mkdtempSync(join(tmpdir(), "konsulara-vercel-a-"));
    const dirB = mkdtempSync(join(tmpdir(), "konsulara-vercel-b-"));
    const savedEnv: Record<string, string | undefined> = {};
    const envKeys = ["PLATFORM_DATA_DIR", "TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN", "DATA_ENCRYPTION_KEY", "ADMIN_EMAIL", "ADMIN_PASSWORD", "VERCEL"];
    for (const k of envKeys) savedEnv[k] = process.env[k];

    const originalFetch = globalThis.fetch;
    globalThis.fetch = createMockTursoFetch(remoteDb) as typeof fetch;

    try {
      // --- Instance Serverless A ---
      process.env.VERCEL = "1";
      process.env.PLATFORM_DATA_DIR = dirA;
      process.env.TURSO_DATABASE_URL = "libsql://konsulara-test.turso.io";
      process.env.TURSO_AUTH_TOKEN = "token-rahasia-turso-12345";
      process.env.DATA_ENCRYPTION_KEY = "kunci-rahasia-ktp-konsulara-2026";
      process.env.ADMIN_EMAIL = ADMIN.email;
      process.env.ADMIN_PASSWORD = ADMIN.password;
      closeDb();

      const consultant = new TestClient();
      const email = uniqueEmail("turso-konsultan");
      expect((await consultant.call(register, "POST", "/api/auth/register", {
        name: "Dewi Konsultan", email, phone: "081234567890", password: PASSWORD, role: "konsultan",
      })).status).toBe(201);

      const saved = await consultant.call(saveProfile, "PUT", "/api/consultants/me", {
        name: "Dewi Konsultan", title: "Konsultan Keuangan UMKM", categories: ["keuangan"], experienceYears: 5,
        priceIdr: 150000, city: "Makassar", online: true, inPerson: false,
        bio: "Mendampingi UMKM menyusun pembukuan dan laporan arus kas rapi.",
        expertise: ["Arus kas"], days: [1, 2], slots: ["09:00"], credentialsNote: "Konsultan keuangan bersertifikat 5 tahun.",
      });
      expect(saved.status).toBe(200);
      const consultantId = saved.json.consultant.id as string;

      expect((await consultant.call(savePhoto, "PUT", "/api/consultants/me/photo", undefined, {}, { raw: SAMPLE_PNG as unknown as BodyInit, contentType: "image/png" })).status).toBe(200);

      expect((await consultant.call(saveSettings, "PUT", "/api/consultants/me/settings", {
        acceptingClients: true, pauseNote: "", blockedDates: [], maxDailyBookings: 4, intakePrompt: "",
        legalName: "Dewi Konsultan", identityNumber: "7371010101950001", bankName: "BRI", bankAccountNumber: "1234567890", bankAccountHolder: "Dewi Konsultan",
      })).status).toBe(200);

      const uploaded = await consultant.call(
        uploadDoc, "POST", "/api/consultants/me/documents?kind=ktp&label=KTP+Dewi",
        undefined, {}, { raw: SAMPLE_KTP_PDF as unknown as BodyInit, contentType: "application/pdf" },
      );
      expect(uploaded.status).toBe(201);
      const docId = uploaded.json.document.id as string;
      expect((await consultant.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Dewi", undefined, {}, { raw: SAMPLE_KTP_PDF as unknown as BodyInit, contentType: "application/pdf" })).status).toBe(201);
      expect((await consultant.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=sertifikat&label=Sertifikat+Dewi", undefined, {}, { raw: SAMPLE_KTP_PDF as unknown as BodyInit, contentType: "application/pdf" })).status).toBe(201);

      // Pastikan di basis data awan Turso, berkas KTP tersimpan TERENKRIPSI (bukan PDF polos)
      const remoteDoc = remoteDb.prepare("SELECT bytes FROM consultant_documents WHERE id=?").get(docId) as { bytes: Uint8Array };
      expect(remoteDoc).toBeTruthy();
      expect(isEncryptedEnvelope(new Uint8Array(remoteDoc.bytes))).toBe(true);
      expect(new TextDecoder().decode(remoteDoc.bytes)).not.toContain("RAHASIA-NIK");

      const admin = new TestClient();
      expect((await admin.call(login, "POST", "/api/auth/login", ADMIN)).status).toBe(200);
      expect((await admin.call(decideConsultant, "POST", `/api/admin/consultants/${consultantId}`, { action: "approve" }, { id: consultantId })).status).toBe(200);

      // --- Simulasi Cold Start Instance Serverless B di folder kosong ---
      closeDb();
      process.env.PLATFORM_DATA_DIR = dirB;

      // Sesi login tetap aktif dan berkas KTP berhasil didekripsi utuh dari Turso!
      const meRes = await consultant.call(me, "GET", "/api/auth/me");
      expect(meRes.status).toBe(200);
      expect(meRes.json.user.email).toBe(email);

      const dlRes = await admin.call(downloadDoc, "GET", `/api/consultants/me/documents/${docId}`, undefined, { docId });
      expect(dlRes.status).toBe(200);
      expect(String(dlRes.json)).toContain("RAHASIA-NIK-3273010101900001");
    } finally {
      closeDb();
      remoteDb.close();
      globalThis.fetch = originalFetch;
      for (const k of envKeys) {
        if (savedEnv[k] === undefined) delete process.env[k];
        else process.env[k] = savedEnv[k];
      }
      rmSync(dirA, { recursive: true, force: true });
      rmSync(dirB, { recursive: true, force: true });
    }
  });

  it("mengenali domain, HTTPS, IP pengunjung, dan penyimpanan memori otomatis pada lingkungan Vercel", () => {
    const vercelEnv = { VERCEL: "1", VERCEL_URL: "konsulara-preview.vercel.app" };
    const req = new Request("http://internal-lambda/api/auth/login", {
      method: "POST",
      headers: {
        Origin: "https://konsulara-preview.vercel.app",
        "x-forwarded-proto": "https",
        "x-forwarded-host": "konsulara-preview.vercel.app",
        "x-forwarded-for": "203.0.113.42, 10.0.0.1",
      },
    });
    expect(isAllowedOrigin(req, vercelEnv)).toBe(true);
    expect(isSecureRequest(req, vercelEnv)).toBe(true);
    expect(clientIp(req, vercelEnv)).toBe("203.0.113.42");
    expect(parseServerEnv({ VERCEL: "1" }).ANALYSIS_STORAGE).toBe("server-memory-demo");
  });

  it("menyimpan foto profil & dokumen terenkripsi ke Backblaze B2 dan hanya mencatat alamat berkas di basis data", async () => {
    const dir = mkdtempSync(join(tmpdir(), "konsulara-b2-"));
    const savedEnv: Record<string, string | undefined> = {};
    const envKeys = ["PLATFORM_DATA_DIR", "B2_ENDPOINT", "B2_BUCKET", "B2_KEY_ID", "B2_APPLICATION_KEY", "DATA_ENCRYPTION_KEY", "ADMIN_EMAIL", "ADMIN_PASSWORD"];
    for (const k of envKeys) savedEnv[k] = process.env[k];
    const objects = new Map<string, Uint8Array>();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const auth = new Headers(init?.headers).get("authorization") ?? "";
      expect(auth).toContain("AWS4-HMAC-SHA256 Credential=b2-key-uji-123/");
      expect(auth).toContain("/us-west-004/s3/aws4_request");
      if (method === "PUT") {
        const body = init?.body instanceof Uint8Array ? init.body : new Uint8Array(await new Response(init?.body).arrayBuffer());
        objects.set(url, body);
        return new Response(null, { status: 200 });
      }
      if (method === "GET") {
        const stored = objects.get(url);
        return stored ? new Response(stored as BodyInit, { status: 200 }) : new Response(null, { status: 404 });
      }
      if (method === "DELETE") {
        objects.delete(url);
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 405 });
    }) as typeof fetch;

    try {
      process.env.PLATFORM_DATA_DIR = dir;
      process.env.B2_ENDPOINT = "https://s3.us-west-004.backblazeb2.com";
      process.env.B2_BUCKET = "konsulara-files";
      process.env.B2_KEY_ID = "b2-key-uji-123";
      process.env.B2_APPLICATION_KEY = "b2-secret-application-key-123456";
      process.env.DATA_ENCRYPTION_KEY = "kunci-enkripsi-b2-konsulara-2026";
      process.env.ADMIN_EMAIL = ADMIN.email;
      process.env.ADMIN_PASSWORD = ADMIN.password;
      closeDb();

      const consultant = new TestClient();
      expect((await consultant.call(register, "POST", "/api/auth/register", {
        name: "Budi B2", email: uniqueEmail("b2"), phone: "081234567890", password: PASSWORD, role: "konsultan",
      })).status).toBe(201);
      const saved = await consultant.call(saveProfile, "PUT", "/api/consultants/me", {
        name: "Budi B2", title: "Konsultan Pemasaran", categories: ["pemasaran"], experienceYears: 2,
        priceIdr: 100000, city: "Makassar", online: true, inPerson: false,
        bio: "Membantu usaha kecil menyusun promosi online yang tepat sasaran dan terukur.",
        expertise: ["Promosi"], days: [1, 2], slots: ["19:00"], credentialsNote: "Pengalaman 2 tahun mengelola pemasaran usaha kecil.",
      });
      const consultantId = saved.json.consultant.id as string;

      // Foto profil masuk ke Backblaze B2, DB hanya menyimpan photo_storage_key (kolom photo NULL)
      expect((await consultant.call(savePhoto, "PUT", "/api/consultants/me/photo", undefined, {}, { raw: SAMPLE_PNG as unknown as BodyInit, contentType: "image/png" })).status).toBe(200);
      const photoRow = getDb().prepare("SELECT photo, photo_storage_key FROM consultants WHERE id=?").get(consultantId) as { photo: Uint8Array | null; photo_storage_key: string | null };
      expect(photoRow.photo).toBeNull();
      expect(photoRow.photo_storage_key).toBe(`consultant-photos/${consultantId}`);
      const fetchedPhoto = await consultant.call(publicPhoto, "GET", `/api/consultants/${consultantId}/photo`, undefined, { id: consultantId });
      expect(fetchedPhoto.status).toBe(200);
      expect(fetchedPhoto.headers.get("content-type")).toBe("image/png");

      // Dokumen CV PDF terenkripsi masuk ke Backblaze B2, DB hanya menyimpan storage_key (bytes kosong)
      const upDoc = await consultant.call(uploadDoc, "POST", "/api/consultants/me/documents?kind=cv&label=CV+Budi", undefined, {}, { raw: SAMPLE_KTP_PDF as unknown as BodyInit, contentType: "application/pdf" });
      expect(upDoc.status).toBe(201);
      const docId = upDoc.json.document.id as string;
      const docRow = getDb().prepare("SELECT bytes, storage_key FROM consultant_documents WHERE id=?").get(docId) as { bytes: Uint8Array; storage_key: string | null };
      expect(docRow.bytes.length).toBe(0);
      expect(docRow.storage_key).toBe(`consultant-docs/${consultantId}/${docId}`);
      const storedUrl = `https://s3.us-west-004.backblazeb2.com/konsulara-files/consultant-docs/${consultantId}/${docId}`;
      expect(isEncryptedEnvelope(objects.get(storedUrl)!)).toBe(true);

      // Saat diunduh, berkas diambil dari B2 dan didekripsi kembali persis seperti aslinya
      const dl = await consultant.call(downloadDoc, "GET", `/api/consultants/me/documents/${docId}`, undefined, { docId });
      expect(dl.status).toBe(200);
      expect(String(dl.json)).toContain("RAHASIA-NIK-3273010101900001");

      // Saat dokumen dihapus, objek di Backblaze B2 ikut terhapus
      expect((await consultant.call(deleteDoc, "DELETE", `/api/consultants/me/documents/${docId}`, undefined, { docId })).status).toBe(200);
      expect(objects.has(storedUrl)).toBe(false);
    } finally {
      closeDb();
      globalThis.fetch = originalFetch;
      for (const k of envKeys) {
        if (savedEnv[k] === undefined) delete process.env[k];
        else process.env[k] = savedEnv[k];
      }
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

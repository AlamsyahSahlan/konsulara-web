import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

import { platformConfig } from "@/server/platform/config";
import { PlatformError } from "@/server/platform/errors";

// Penanda amplop terenkripsi AES-256-GCM: "KENC1" (5 byte) + IV (12 byte) + Tag autentikasi (16 byte) + Ciphertext.
const MAGIC = Buffer.from("KENC1", "ascii");
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const HEADER_LENGTH = MAGIC.length + IV_LENGTH + TAG_LENGTH;

function deriveKey(secret: string): Buffer {
  const derived = hkdfSync(
    "sha256",
    Buffer.from(secret, "utf8"),
    Buffer.from("konsulara-platform-v1", "utf8"),
    Buffer.from("private-blob-aes-256-gcm", "utf8"),
    32,
  );
  return Buffer.from(derived);
}

export function hasEncryptionKey(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(platformConfig(env).DATA_ENCRYPTION_KEY);
}

export function isEncryptedEnvelope(bytes: Uint8Array): boolean {
  if (bytes.length < HEADER_LENGTH) return false;
  for (let i = 0; i < MAGIC.length; i += 1) {
    if (bytes[i] !== MAGIC[i]) return false;
  }
  return true;
}

// Mengenkripsi berkas rahasia (KTP, sertifikat, lampiran privat) sebelum disimpan ke basis data.
// Pada server awan (Vercel / Turso), DATA_ENCRYPTION_KEY wajib diisi agar KTP tidak pernah tersimpan polos.
export function sealPrivateBytes(plain: Uint8Array, env: Record<string, string | undefined> = process.env): Uint8Array {
  const cfg = platformConfig(env);
  if (!cfg.DATA_ENCRYPTION_KEY) {
    if (cfg.isVercel || cfg.isTursoConfigured) {
      throw new PlatformError(
        "UNAVAILABLE",
        "Server awan wajib mengatur DATA_ENCRYPTION_KEY (minimal 16 karakter) di variabel lingkungan sebelum menyimpan dokumen KTP/privat.",
      );
    }
    return plain;
  }
  const key = deriveKey(cfg.DATA_ENCRYPTION_KEY);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return new Uint8Array(Buffer.concat([MAGIC, iv, tag, encrypted]));
}

// Membuka amplop AES-256-GCM saat diunduh oleh pemilik atau Admin; tetap kompatibel dengan baris lokal lama yang belum dienkripsi.
export function openPrivateBytes(stored: Uint8Array, env: Record<string, string | undefined> = process.env): Uint8Array {
  if (!isEncryptedEnvelope(stored)) return stored;
  const cfg = platformConfig(env);
  if (!cfg.DATA_ENCRYPTION_KEY) {
    throw new PlatformError(
      "UNAVAILABLE",
      "Berkas ini dienkripsi, tetapi DATA_ENCRYPTION_KEY belum diatur di variabel lingkungan server.",
    );
  }
  const key = deriveKey(cfg.DATA_ENCRYPTION_KEY);
  const iv = stored.subarray(MAGIC.length, MAGIC.length + IV_LENGTH);
  const tag = stored.subarray(MAGIC.length + IV_LENGTH, HEADER_LENGTH);
  const ciphertext = stored.subarray(HEADER_LENGTH);
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return new Uint8Array(Buffer.concat([decipher.update(ciphertext), decipher.final()]));
  } catch {
    throw new PlatformError("UNAVAILABLE", "Gagal mendekripsi berkas privat. Pastikan DATA_ENCRYPTION_KEY sesuai.");
  }
}

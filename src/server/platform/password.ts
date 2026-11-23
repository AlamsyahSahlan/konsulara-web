import "server-only";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

// scrypt dengan parameter eksplisit disimpan bersama hash, sehingga parameter dapat dinaikkan tanpa memutus login lama.
const PARAMS = { N: 16384, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 } as const;

function derive(password: string, salt: Buffer, params: { N: number; r: number; p: number; keylen: number }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password.normalize("NFKC"), salt, params.keylen, { N: params.N, r: params.r, p: params.p, maxmem: PARAMS.maxmem }, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltText, hashText] = parts;
  const params = { N: Number(n), r: Number(r), p: Number(p), keylen: 0 };
  const expected = Buffer.from(hashText, "base64");
  if (!Number.isInteger(params.N) || !Number.isInteger(params.r) || !Number.isInteger(params.p) || params.N > 2 ** 20 || expected.length === 0) return false;
  params.keylen = expected.length;
  try {
    const actual = await derive(password, Buffer.from(saltText, "base64"), params);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

let dummy: Promise<string> | undefined;
// Dipakai saat email tidak ditemukan agar waktu respons tidak membocorkan keberadaan akun.
export async function verifyAgainstDummy(password: string): Promise<void> {
  dummy ??= hashPassword("tidak-pernah-cocok-" + randomBytes(8).toString("hex"));
  await verifyPassword(password, await dummy);
}

export type PasswordCheck = { ok: true } | { ok: false; message: string };

export function checkPasswordPolicy(password: string, email: string): PasswordCheck {
  if (password.length < 10) return { ok: false, message: "Kata sandi minimal 10 karakter." };
  if (password.length > 128) return { ok: false, message: "Kata sandi maksimal 128 karakter." };
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return { ok: false, message: "Kata sandi harus memuat huruf dan angka." };
  if (email && password.toLowerCase().includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length >= 4) {
    return { ok: false, message: "Kata sandi tidak boleh memuat bagian dari emailmu." };
  }
  return { ok: true };
}

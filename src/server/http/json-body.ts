import "server-only";
import { appLogger } from "@/server/logging/app-logger";

export class JsonBodyError extends Error {
  constructor(readonly code: "UNSUPPORTED_MEDIA_TYPE" | "INVALID_JSON" | "PAYLOAD_TOO_LARGE" | "TIMEOUT", message: string) {
    super(message);
  }
}

export async function readJsonBody(request: Request, limit = 32 * 1024): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new JsonBodyError("UNSUPPORTED_MEDIA_TYPE", "Gunakan Content-Type application/json.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new JsonBodyError("INVALID_JSON", "Body JSON wajib diisi.");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new JsonBodyError("TIMEOUT", "Batas waktu membaca body terlampaui.")), 10000);
  });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        throw new JsonBodyError("PAYLOAD_TOO_LARGE", `Input maksimal ${limit / 1024} KiB.`);
      }
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => appLogger.warn("Pembatalan stream request gagal", { code: "BODY_CANCEL_FAILED" }));
    reader.releaseLock();
  }
  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    throw new JsonBodyError("INVALID_JSON", "Body bukan JSON UTF-8 yang valid.");
  }
}

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; signal?: AbortSignal };

// Pembungkus fetch untuk API platform: cookie sesi ikut terkirim, galat dikembalikan sebagai ApiError berbahasa Indonesia.
export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      credentials: "same-origin",
      signal: options.signal,
      ...(options.body !== undefined ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(options.body) } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.", "NETWORK", 0);
  }
  const data = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? "Terjadi kesalahan. Coba lagi sebentar lagi.", data?.error?.code ?? "UNKNOWN", response.status);
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : "Terjadi kesalahan. Coba lagi sebentar lagi.";
}

export async function uploadImage(path: string, blob: Blob): Promise<void> {
  let response: Response;
  try {
    response = await fetch(path, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": blob.type }, body: blob });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server.", "NETWORK", 0);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(data?.error?.message ?? "Foto gagal diunggah.", data?.error?.code ?? "UNKNOWN", response.status);
  }
}

export function uploadPhoto(blob: Blob): Promise<void> {
  return uploadImage("/api/consultants/me/photo", blob);
}

export async function uploadBinary<T = unknown>(path: string, blob: Blob, method = "POST"): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: { "Content-Type": blob.type || "application/octet-stream" },
      body: blob,
    });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server.", "NETWORK", 0);
  }
  const data = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? "Berkas gagal diunggah.", data?.error?.code ?? "UNKNOWN", response.status);
  }
  return data as T;
}


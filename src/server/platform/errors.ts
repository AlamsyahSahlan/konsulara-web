import "server-only";

export type PlatformErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID_INPUT" | "BAD_REQUEST" | "CONFLICT" | "RATE_LIMITED"
  | "ORIGIN_FORBIDDEN" | "PAYLOAD_TOO_LARGE" | "UNSUPPORTED_MEDIA_TYPE" | "UNAVAILABLE" | "INTERNAL";

const STATUS: Record<PlatformErrorCode, number> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, INVALID_INPUT: 422, BAD_REQUEST: 400, CONFLICT: 409, RATE_LIMITED: 429,
  ORIGIN_FORBIDDEN: 403, PAYLOAD_TOO_LARGE: 413, UNSUPPORTED_MEDIA_TYPE: 415, UNAVAILABLE: 503, INTERNAL: 500,
};

export class PlatformError extends Error {
  readonly status: number;
  constructor(readonly code: PlatformErrorCode, message: string, readonly retryAfter?: number) {
    super(message);
    this.name = "PlatformError";
    this.status = STATUS[code];
  }
}

export const notFound = (what = "Data") => new PlatformError("NOT_FOUND", `${what} tidak ditemukan.`);
export const forbidden = (message = "Kamu tidak punya akses ke data ini.") => new PlatformError("FORBIDDEN", message);
export const invalid = (message: string) => new PlatformError("INVALID_INPUT", message);
export const conflict = (message: string) => new PlatformError("CONFLICT", message);

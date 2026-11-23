import "server-only";

import { randomUUID } from "node:crypto";

export const CORRELATION_HEADER = "x-correlation-id";

const VALID_CORRELATION_ID = /^[A-Za-z0-9._:-]{8,128}$/;

// ID dari klien dipakai hanya jika formatnya aman; jika tidak, server membuat ID baru.
export function resolveCorrelationId(
  incoming: string | null | undefined,
  generate: () => string = randomUUID,
): string {
  if (incoming && VALID_CORRELATION_ID.test(incoming)) {
    return incoming;
  }
  return generate();
}

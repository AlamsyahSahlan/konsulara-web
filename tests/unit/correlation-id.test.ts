import { describe, expect, it } from "vitest";

import { resolveCorrelationId } from "@/server/http/correlation-id";

const fallback = () => "generated-id-0001";

describe("resolveCorrelationId", () => {
  it("mempertahankan ID klien yang formatnya aman", () => {
    expect(resolveCorrelationId("req-2026.01_abc:42", fallback)).toBe("req-2026.01_abc:42");
  });

  it("membuat ID baru ketika header tidak ada", () => {
    expect(resolveCorrelationId(null, fallback)).toBe("generated-id-0001");
    expect(resolveCorrelationId(undefined, fallback)).toBe("generated-id-0001");
  });

  it("membuat ID baru untuk nilai yang terlalu pendek, terlalu panjang, atau berisi karakter berbahaya", () => {
    expect(resolveCorrelationId("abc", fallback)).toBe("generated-id-0001");
    expect(resolveCorrelationId("a".repeat(129), fallback)).toBe("generated-id-0001");
    expect(resolveCorrelationId("abc\r\nSet-Cookie: x=1", fallback)).toBe("generated-id-0001");
    expect(resolveCorrelationId("<script>alert(1)</script>", fallback)).toBe("generated-id-0001");
  });
});

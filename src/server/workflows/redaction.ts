import "server-only";
import type { WorkflowInput } from "@/features/workflows/workflow-contract";

export type RedactionCounts = { email: number; phone: number; credential: number; numericId: number };

export function redactCredentials(text: string, counts: Pick<RedactionCounts, "credential"> = { credential: 0 }) {
  return text
    .replace(/\b(?:api[_ -]?key|password|passwd|kata sandi|token|secret)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, () => { counts.credential++; return "[RAHASIA]"; })
    .replace(/\bBearer\s+[a-z0-9._~+/-]+=*/gi, () => { counts.credential++; return "[RAHASIA]"; });
}

export function redactText(text: string, counts: RedactionCounts = { email: 0, phone: 0, credential: 0, numericId: 0 }) {
  return redactCredentials(text, counts)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, () => { counts.email++; return "[EMAIL]"; })
    .replace(/\b\d{12,19}\b/g, () => { counts.numericId++; return "[ID-NUMERIK]"; })
    .replace(/(?:\+?\d[\d ().-]{6,}\d)/g, (match, offset: number, whole: string) => {
      const digits = match.replace(/\D/g, "").length;
      if (digits < 8 || digits > 19) return match;
      // Nominal rupiah (Rp4.000.000) bukan nomor telepon.
      if (/\bRp\.?\s*$/i.test(whole.slice(Math.max(0, offset - 6), offset)) || /^\d{1,3}(?:\.\d{3})+$/.test(match.trim())) return match;
      counts.phone++;
      return "[TELEPON]";
    });
}

export function redactWorkflowInput(input: WorkflowInput) {
  const counts: RedactionCounts = { email: 0, phone: 0, credential: 0, numericId: 0 };
  return {
    input: {
      ...input, title: redactText(input.title, counts),
      businessContext: redactText(input.businessContext, counts),
      messages: input.messages.map((message) => redactText(message, counts)),
    },
    counts,
  };
}

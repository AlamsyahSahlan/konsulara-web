import { z } from "zod";
import { AGENT_SCHEMAS } from "@/features/agent-registry/registry";

export const MAX_RUN_BODY_BYTES = 32 * 1024;
export const MAX_ACTIVITY_ITEMS = 20;
export const executionModeSchema = z.enum(["mock"]);
export type ExecutionMode = z.infer<typeof executionModeSchema>;
export const RUN_ERROR_CODES = [
  "AGENT_NOT_FOUND", "AGENT_DISABLED", "INVALID_INPUT", "INVALID_JSON",
  "PAYLOAD_TOO_LARGE", "UNSUPPORTED_MEDIA_TYPE", "TIMEOUT", "CANCELLED",
  "INVALID_OUTPUT", "EXECUTION_FAILED",
  "RATE_LIMITED", "PROVIDER_UNAVAILABLE", "PROVIDER_DISABLED", "PROVIDER_REFUSED",
  "SESSION_REQUIRED", "ORIGIN_FORBIDDEN", "ROLE_FORBIDDEN", "INVALID_REQUEST",
  "BUDGET_EXCEEDED", "BUDGET_UNAVAILABLE",
] as const;
export type RunErrorCode = typeof RUN_ERROR_CODES[number];

const runMetadata = {
  runId: z.string().uuid(),
  agentId: z.string(),
  configVersion: z.string().nullable(),
  mode: executionModeSchema,
  startedAt: z.iso.datetime(),
  durationMs: z.number().nonnegative(),
};
export const runResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({ ...runMetadata, status: z.literal("succeeded"), output: z.unknown() }),
  z.strictObject({
    ...runMetadata,
    status: z.literal("failed"),
    error: z.strictObject({
      code: z.enum(RUN_ERROR_CODES),
      message: z.string(),
      issues: z.array(z.strictObject({ path: z.string(), message: z.string() })).optional(),
    }),
  }),
]).superRefine((result, ctx) => {
  if (result.status !== "succeeded") return;
  const definition = Object.entries(AGENT_SCHEMAS).find(([id]) => id === result.agentId)?.[1];
  if (!definition || !definition.output.safeParse(result.output).success) ctx.addIssue({ code: "custom", message: "Output agent tidak sesuai kontrak." });
});
export type RunResponse = z.infer<typeof runResponseSchema>;

export const RUN_HTTP_STATUS: Record<RunErrorCode, number> = {
  AGENT_NOT_FOUND: 404, AGENT_DISABLED: 409, INVALID_INPUT: 422,
  INVALID_JSON: 400, PAYLOAD_TOO_LARGE: 413, UNSUPPORTED_MEDIA_TYPE: 415,
  TIMEOUT: 504, CANCELLED: 408, INVALID_OUTPUT: 502, EXECUTION_FAILED: 500,
  RATE_LIMITED: 429, PROVIDER_UNAVAILABLE: 503, PROVIDER_DISABLED: 503, PROVIDER_REFUSED: 422,
  SESSION_REQUIRED: 401, ORIGIN_FORBIDDEN: 403, ROLE_FORBIDDEN: 403, INVALID_REQUEST: 400,
  BUDGET_EXCEEDED: 429, BUDGET_UNAVAILABLE: 503,
};

export class AgentRunError extends Error {
  constructor(
    readonly code: RunErrorCode,
    message: string,
    readonly issues?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "AgentRunError";
  }
}

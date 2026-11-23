import { z } from "zod";
import { executionModeSchema } from "@/features/agent-registry/run-contract";
import { AGENT_SCHEMAS, reportOutputSchema } from "@/features/agent-registry/registry";
import { principalSchema, workflowIdSchema, TASK_STATUSES } from "@/features/tasks/task-contract";
import { RUN_STATUSES, stepSchema } from "@/features/workflows/workflow-contract";
import { analysisStorageSchema } from "@/features/analyses/analysis-contract";
import { AI_MAX_OUTPUT_TOKENS, COPILOT_DEADLINE_MS } from "@/features/analyses/ai-contract";

export const apiErrorSchema = z.strictObject({
  error: z.strictObject({ code: z.string(), message: z.string(), correlationId: z.string().min(1).max(128) }),
});
export const agentApiSchema = z.strictObject({
  id: workflowIdSchema, name: z.string(), role: z.string(), description: z.string(),
  capabilities: z.array(z.string()), instructions: z.array(z.string()), constraints: z.array(z.string()),
  status: z.enum(["mock_ready", "disabled"]), version: z.string(), timeoutMs: z.number().positive(),
  mode: z.literal("mock"),
  errorPolicy: z.strictObject({ retries: z.literal(0), onFailure: z.literal("return_error"), validateOutput: z.literal(true) }),
  inputSchema: z.json(), outputSchema: z.json(),
  supportedModes: z.array(executionModeSchema),
});
export const agentsApiSchema = z.strictObject({ agents: z.array(agentApiSchema) });
export const agentDetailApiSchema = z.strictObject({ agent: agentApiSchema });
const scoped = { principal: principalSchema, storage: z.literal("server-memory-demo") };
export const stepsApiSchema = z.strictObject({ ...scoped, workflowId: z.string().uuid(), steps: z.array(stepSchema).length(7) });
export const stepApiSchema = z.strictObject({ ...scoped, workflowId: z.string().uuid(), step: stepSchema });
export const workflowOutputApiSchema = z.strictObject({
  ...scoped, workflowId: z.string().uuid(), status: z.enum(RUN_STATUSES), mode: executionModeSchema, output: reportOutputSchema.nullable(),
});
export const taskOutputApiSchema = z.strictObject({
  ...scoped, taskId: z.string().uuid(), agentId: workflowIdSchema, status: z.enum(TASK_STATUSES), mode: executionModeSchema, output: z.unknown().nullable(),
}).refine((value) => value.output === null || AGENT_SCHEMAS[value.agentId].output.safeParse(value.output).success, "Output tidak sesuai schema agent.");
export const reviewRequestSchema = z.strictObject({ decision: z.enum(["approve", "reject"]), revision: z.number().int().positive() });
export const statusApiSchema = z.strictObject({
  status: z.literal("ok"), defaultMode: z.literal("mock"), copilotEnabled: z.boolean(),
  analysisModes: z.tuple([z.literal("mock"), z.literal("copilot")]),
  liveVerification: z.literal("not_verified"), storage: z.literal("server-memory-demo"),
  analysisStorage: analysisStorageSchema,
  files: z.literal("unsupported"), maxInputBytes: z.literal(32768), requestBodyTimeoutMs: z.literal(10000),
  mockTimeoutMs: z.literal(5000), copilotTimeoutMs: z.literal(COPILOT_DEADLINE_MS),
  maxProviderOutputBytes: z.literal(131072),
  analysisMaxOutputTokens: z.literal(AI_MAX_OUTPUT_TOKENS),
  policyVersion: z.string(), limitsScope: z.literal("single-process"),
});
export const healthApiSchema = z.strictObject({
  status: z.literal("ok"), service: z.literal("ovis-ai"), timestamp: z.iso.datetime(), correlationId: z.string(),
  checks: z.strictObject({ app: z.literal("ok"), database: z.enum(["not_configured", "configured_not_checked", "sqlite_ready"]) }),
});

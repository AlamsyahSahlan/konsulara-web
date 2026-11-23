import "server-only";
import { z } from "zod";
import { analystInputSchema, analystOutputSchema, reportInputSchema, reportOutputSchema, supportInputSchema, supportOutputSchema } from "@/features/agent-registry/registry";
import { classificationSchema, workflowInputSchema, type WorkflowRun, type WorkflowStep } from "@/features/workflows/workflow-contract";
import { redactText, redactWorkflowInput } from "@/server/workflows/redaction";

export class WorkflowExecutionError extends Error {
  constructor(readonly code: string, message: string, readonly retryable = false) { super(message); }
}
export { classificationSchema } from "@/features/workflows/workflow-contract";

export async function withStepDeadline<T>(timeoutMs: number, signal: AbortSignal, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (signal.aborted) throw new WorkflowExecutionError("CANCELLED", "Workflow dibatalkan.");
  const child = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      const stop = (code: string, message: string) => {
        child.abort();
        reject(new WorkflowExecutionError(code, message, code === "STEP_TIMEOUT"));
      };
      timer = setTimeout(() => stop("STEP_TIMEOUT", "Batas waktu step terlampaui."), timeoutMs);
      abort = () => stop("CANCELLED", "Workflow dibatalkan.");
      signal.addEventListener("abort", abort, { once: true });
    });
    return await Promise.race([Promise.resolve().then(() => work(child.signal)), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
    if (abort) signal.removeEventListener("abort", abort);
  }
}

function dependency(run: WorkflowRun, id: string) {
  const step = run.steps.find((item) => item.id === id);
  if (!step || step.status !== "succeeded") throw new WorkflowExecutionError("DEPENDENCY_FAILED", "Output dependency belum tersedia.");
  return step.output;
}

export function stepInput(run: WorkflowRun, step: WorkflowStep): unknown {
  switch (step.id) {
    case "receive": return { messageCount: run.input.messages.length, rawStored: false };
    case "validate": return { ...run.input, receipt: dependency(run, "receive") };
    case "redact": {
      dependency(run, "validate");
      return run.input;
    }
    case "classify": return workflowInputSchema.parse(dependency(run, "redact"));
    case "aggregate": {
      const classifications = classificationSchema.parse(dependency(run, "classify"));
      return analystInputSchema.parse({
        question: "Hitung statistik jumlah pesan per kategori; bukan analisis sentimen atau prediksi bisnis.",
        numericColumns: ["jumlah"],
        rows: ["pertanyaan", "keluhan", "permintaan", "lainnya"].map((category) => ({
          kategori: category, jumlah: classifications.filter((item) => item.result.category === category).length,
        })),
      });
    }
    case "report": {
      const classifications = classificationSchema.parse(dependency(run, "classify"));
      const aggregate = analystOutputSchema.parse(dependency(run, "aggregate"));
      return reportInputSchema.parse({
        title: run.title,
        sources: [
          { sourceId: `${run.id}:classify`, agentName: "Customer Support Agent", content: classifications.map((item) => `${item.messageId}: ${item.result.category}`).join("\n") + "\nDraf respons tersimpan pada step klasifikasi dan wajib ditinjau; tidak ada pesan dikirim." },
          { sourceId: `${run.id}:aggregate`, agentName: "Data Analyst Agent", content: JSON.stringify({ rowCount: aggregate.rowCount, statistics: aggregate.statistics }) },
        ],
      });
    }
    case "review": return reportOutputSchema.parse(dependency(run, "report"));
  }
}

export async function executeStep(
  run: WorkflowRun, step: WorkflowStep, signal: AbortSignal,
  call: (id: string, input: unknown, signal: AbortSignal) => Promise<unknown>,
  authorize: () => void,
): Promise<unknown> {
  authorize();
  switch (step.id) {
    case "receive": return { accepted: true, messageCount: run.input.messages.length, rawStored: false };
    case "validate":
      workflowInputSchema.parse(run.input);
      return { schemaValid: true, accessAllowed: true, dataAllowed: true };
    case "redact": return workflowInputSchema.parse(redactWorkflowInput(run.input).input);
    case "classify": {
      const input = workflowInputSchema.parse(step.input);
      const output: z.infer<typeof classificationSchema> = [];
      for (const [index, message] of input.messages.entries()) {
        authorize();
        const raw = await call(`message-${index + 1}`, supportInputSchema.parse({ message, businessContext: input.businessContext }), signal);
        const result = supportOutputSchema.parse(raw);
        output.push({ messageId: `message-${index + 1}`, result });
      }
      return classificationSchema.parse(output);
    }
    case "aggregate": return analystOutputSchema.parse(await call("aggregate", step.input, signal));
    case "report": return reportOutputSchema.parse(await call("report", step.input, signal));
    case "review": return { status: "needs_review", reportStep: "report", externalActions: false };
  }
}

export function safeAgentOutput(agentId: string, output: unknown): unknown {
  if (agentId === "customer-support") {
    const value = supportOutputSchema.parse(output);
    return supportOutputSchema.parse({ ...value, draft: redactText(value.draft), limitations: value.limitations.map((item) => redactText(item)) });
  }
  if (agentId === "data-analyst") {
    const value = analystOutputSchema.parse(output);
    return analystOutputSchema.parse({ ...value, summary: redactText(value.summary), limitations: value.limitations.map((item) => redactText(item)) });
  }
  if (agentId !== "report-generator") throw new WorkflowExecutionError("AGENT_NOT_FOUND", "Agent workflow tidak dikenali.");
  const value = reportOutputSchema.parse(output);
  return reportOutputSchema.parse({
    ...value, title: redactText(value.title),
    sections: value.sections.map((section) => ({ ...section, heading: redactText(section.heading), content: redactText(section.content) })),
    limitations: value.limitations.map((item) => redactText(item)),
  });
}

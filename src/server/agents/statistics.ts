import "server-only";
import type { z } from "zod";
import type { analystInputSchema } from "@/features/agent-registry/registry";

export function calculateStatistics(data: z.infer<typeof analystInputSchema>) {
  return data.numericColumns.map((column) => {
    const values = data.rows.map((row) => {
      const value = row[column];
      if (typeof value !== "number") throw new Error("Input numerik belum divalidasi.");
      return value;
    });
    const sum = values.reduce((total, value) => total + value, 0);
    return { column, count: values.length, sum, min: Math.min(...values), max: Math.max(...values), mean: sum / values.length };
  });
}

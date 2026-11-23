import { handle, requireUser } from "@/server/platform/http";
import { createReport, reportSchema } from "@/server/platform/reports";

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(reportSchema);
    return createReport(requireUser(context), input);
  });
}

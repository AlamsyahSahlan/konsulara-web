import { handle, requireUser } from "@/server/platform/http";
import { decideReport, reportDecisionSchema } from "@/server/platform/reports";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(reportDecisionSchema);
    return { report: decideReport(requireUser(context), (await params).id, input) };
  });
}

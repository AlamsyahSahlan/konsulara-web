import { decideConsultantPayout, payoutDecisionSchema } from "@/server/platform/escrow";
import { handle, requireUser } from "@/server/platform/http";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(payoutDecisionSchema);
    return { payout: decideConsultantPayout(requireUser(context), (await params).id, input) };
  });
}

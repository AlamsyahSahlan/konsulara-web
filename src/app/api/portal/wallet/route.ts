import { getConsultantWallet, payoutRequestSchema, requestConsultantPayout } from "@/server/platform/escrow";
import { handle, requireUser } from "@/server/platform/http";

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => ({
    wallet: getConsultantWallet(requireUser(context)),
  }));
}

export async function POST(request: Request) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    await context.json(payoutRequestSchema);
    return requestConsultantPayout(requireUser(context));
  });
}

import { handle, requireUser } from "@/server/platform/http";
import { getInvoice } from "@/server/platform/invoices";
import { paymentsEnabled } from "@/server/platform/payments";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user" }, async (context) => ({
    invoice: getInvoice(requireUser(context), (await params).id), paymentsEnabled: paymentsEnabled(),
  }));
}

import { handle, requireUser } from "@/server/platform/http";
import { paySchema, startPayment } from "@/server/platform/invoices";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const { method } = await context.json(paySchema);
    return startPayment(requireUser(context), (await params).id, method);
  });
}

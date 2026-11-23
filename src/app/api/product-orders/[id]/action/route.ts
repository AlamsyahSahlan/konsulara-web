import { actOnProductOrder, productOrderActionSchema } from "@/server/platform/product-orders";
import { handle, requireUser } from "@/server/platform/http";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const input = await context.json(productOrderActionSchema);
    return { order: actOnProductOrder(requireUser(context), (await params).id, input) };
  });
}

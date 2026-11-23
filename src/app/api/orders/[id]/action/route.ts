import { handle, requireUser } from "@/server/platform/http";
import { actOnOrder, orderActionSchema } from "@/server/platform/orders";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const input = await context.json(orderActionSchema);
    return { order: actOnOrder(requireUser(context), (await params).id, input) };
  });
}

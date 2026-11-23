import { handle, requireUser } from "@/server/platform/http";
import { createOrder, listMine, orderCreateSchema } from "@/server/platform/orders";

export async function GET(request: Request) {
  return handle(request, { access: "user" }, (context) => ({ orders: listMine(requireUser(context)) }));
}

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(orderCreateSchema);
    return { order: createOrder(requireUser(context), input) };
  });
}

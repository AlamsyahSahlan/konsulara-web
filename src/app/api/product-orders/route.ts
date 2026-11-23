import { handle, requireUser } from "@/server/platform/http";
import { createProductOrder, listMyProductOrders, productOrderCreateSchema } from "@/server/platform/product-orders";

export async function GET(request: Request) {
  return handle(request, { access: "user" }, (context) => ({ orders: listMyProductOrders(requireUser(context)) }));
}

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(productOrderCreateSchema);
    return { order: createProductOrder(requireUser(context), input) };
  });
}

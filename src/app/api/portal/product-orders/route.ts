import { handle, requireUser } from "@/server/platform/http";
import { listProductOrdersForOperator } from "@/server/platform/product-orders";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => ({ orders: listProductOrdersForOperator(requireUser(context)) }));
}

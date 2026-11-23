import { handle } from "@/server/platform/http";
import { listProducts } from "@/server/platform/shop-products";

export async function GET(request: Request) {
  return handle(request, { access: "public" }, () => ({ products: listProducts() }));
}

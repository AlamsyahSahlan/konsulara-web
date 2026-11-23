import { handle, requireUser } from "@/server/platform/http";
import { listProducts, productInputSchema, saveProduct } from "@/server/platform/shop-products";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, () => ({ products: listProducts(true) }));
}

export async function POST(request: Request) {
  return handle(request, { access: "admin", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(productInputSchema, 32 * 1024);
    return { product: saveProduct(requireUser(context), input) };
  });
}

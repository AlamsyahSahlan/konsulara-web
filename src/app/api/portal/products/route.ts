import { handle, requireUser } from "@/server/platform/http";
import { listMyConsultantProducts, productInputSchema, saveConsultantProduct } from "@/server/platform/shop-products";

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => ({
    products: listMyConsultantProducts(requireUser(context)),
  }));
}

export async function POST(request: Request) {
  return handle(request, { access: "consultant", mutate: true, status: 201 }, async (context) => ({
    product: saveConsultantProduct(requireUser(context), await context.json(productInputSchema)),
  }));
}

import { handle, requireUser } from "@/server/platform/http";
import { productInputSchema, saveConsultantProduct } from "@/server/platform/shop-products";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => ({
    product: saveConsultantProduct(requireUser(context), await context.json(productInputSchema), (await params).id),
  }));
}

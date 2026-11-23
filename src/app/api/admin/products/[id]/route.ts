import { handle, requireUser } from "@/server/platform/http";
import { deleteProduct, productInputSchema, saveProduct } from "@/server/platform/shop-products";
import { permanentDeleteSchema } from "@/server/platform/admin-policy";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(productInputSchema, 32 * 1024);
    return { product: saveProduct(requireUser(context), input, (await params).id) };
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    deleteProduct(requireUser(context), (await params).id, await context.json(permanentDeleteSchema));
    return { ok: true };
  });
}

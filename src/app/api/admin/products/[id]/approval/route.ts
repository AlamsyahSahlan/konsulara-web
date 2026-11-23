import { handle, requireUser } from "@/server/platform/http";
import { decideProductApproval, productApprovalSchema } from "@/server/platform/shop-products";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(productApprovalSchema);
    return { product: decideProductApproval(requireUser(context), (await params).id, input) };
  });
}

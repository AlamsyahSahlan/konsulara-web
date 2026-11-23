import { handle, requireUser } from "@/server/platform/http";
import { downloadOrderDeliverable } from "@/server/platform/orders";

type Params = { params: Promise<{ id: string; itemId: string }> };

export async function GET(request: Request, { params }: Params) {
  return handle(request, { access: "user" }, async (context) => {
    const { id, itemId } = await params;
    const file = downloadOrderDeliverable(requireUser(context), id, itemId);
    return new Response(file.bytes as BodyInit, {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}

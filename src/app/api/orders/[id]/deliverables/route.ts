import { PlatformError } from "@/server/platform/errors";
import { handle, readBinaryBody, requireUser } from "@/server/platform/http";
import { orderFileQuerySchema, orderNoteSchema, postOrderDeliverable } from "@/server/platform/orders";

const ALLOWED_FILE_TYPES = ["application/pdf", "text/csv", "image/png", "image/jpeg", "image/webp"];

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const orderId = (await params).id;
    const contentType = request.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (contentType === "application/json") {
      const body = await context.json(orderNoteSchema);
      return { deliverable: postOrderDeliverable(requireUser(context), orderId, body.note) };
    }
    if (!ALLOWED_FILE_TYPES.includes(contentType)) {
      throw new PlatformError("UNSUPPORTED_MEDIA_TYPE", "Lampiran harus berformat PDF, CSV, PNG, JPEG, atau WebP.");
    }
    const query = context.query(orderFileQuerySchema);
    const bytes = await readBinaryBody(request, 1024 * 1024);
    return {
      deliverable: postOrderDeliverable(requireUser(context), orderId, query.note, {
        filename: query.filename,
        declaredType: contentType,
        bytes,
      }),
    };
  });
}

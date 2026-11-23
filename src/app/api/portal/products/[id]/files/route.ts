import { z } from "zod";

import { PlatformError } from "@/server/platform/errors";
import { handle, readBinaryBody, requireUser } from "@/server/platform/http";
import {
  deleteProductDigitalFile,
  digitalFileQuerySchema,
  PRODUCT_DIGITAL_FILE_LIMIT,
  uploadProductDigitalFile,
} from "@/server/platform/shop-products";

type Params = { params: Promise<{ id: string }> };
const ALLOWED = ["application/pdf", "text/csv", "application/csv"];
const deleteQuerySchema = z.strictObject({ slug: z.string().trim().min(1).max(100) });

export async function POST(request: Request, { params }: Params) {
  return handle(request, { access: "consultant", mutate: true, status: 201 }, async (context) => {
    const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!ALLOWED.includes(contentType)) {
      throw new PlatformError("UNSUPPORTED_MEDIA_TYPE", "Berkas digital harus berupa PDF atau CSV.");
    }
    const { label } = context.query(digitalFileQuerySchema);
    const bytes = await readBinaryBody(request, PRODUCT_DIGITAL_FILE_LIMIT);
    return { product: uploadProductDigitalFile(requireUser(context), (await params).id, label, bytes, contentType) };
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    const { slug } = context.query(deleteQuerySchema);
    return { product: deleteProductDigitalFile(requireUser(context), (await params).id, slug) };
  });
}

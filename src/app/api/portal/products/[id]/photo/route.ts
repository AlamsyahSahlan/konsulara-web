import { PlatformError } from "@/server/platform/errors";
import { handle, readBinaryBody, requireUser } from "@/server/platform/http";
import { clearProductPhoto, PRODUCT_PHOTO_LIMIT, setProductPhoto } from "@/server/platform/shop-products";

type Params = { params: Promise<{ id: string }> };
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

export async function PUT(request: Request, { params }: Params) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    const type = request.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!ALLOWED.includes(type)) throw new PlatformError("UNSUPPORTED_MEDIA_TYPE", "Foto harus berformat PNG, JPEG, atau WebP.");
    setProductPhoto(requireUser(context), (await params).id, await readBinaryBody(request, PRODUCT_PHOTO_LIMIT));
    return { ok: true };
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    clearProductPhoto(requireUser(context), (await params).id);
    return { ok: true };
  });
}

import { PlatformError } from "@/server/platform/errors";
import { handle, readBinaryBody, requireUser } from "@/server/platform/http";
import { PRODUCT_PHOTO_LIMIT, clearProductPhoto, setProductPhoto } from "@/server/platform/shop-products";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!["image/png", "image/jpeg", "image/webp"].includes(type)) throw new PlatformError("UNSUPPORTED_MEDIA_TYPE", "Kirim foto sebagai PNG, JPEG, atau WebP.");
    const admin = requireUser(context);
    context.limit(`product-photo:${admin.id}`, 60, 3600000);
    setProductPhoto(admin, (await params).id, await readBinaryBody(request, PRODUCT_PHOTO_LIMIT));
    return { ok: true };
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    clearProductPhoto(requireUser(context), (await params).id);
    return { ok: true };
  });
}

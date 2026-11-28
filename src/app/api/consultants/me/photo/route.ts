import { handle, readBinaryBody } from "@/server/platform/http";
import { PlatformError } from "@/server/platform/errors";
import { setPhoto } from "@/server/platform/consultants";

const PHOTO_LIMIT = 400 * 1024;

export async function PUT(request: Request) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!["image/png", "image/jpeg", "image/webp"].includes(type)) throw new PlatformError("UNSUPPORTED_MEDIA_TYPE", "Kirim foto sebagai PNG, JPEG, atau WebP.");
    context.limit(`photo:${context.user!.id}`, 10, 3600000);
    await setPhoto(context.user!, await readBinaryBody(request, PHOTO_LIMIT));
    return { ok: true };
  });
}

import { handle } from "@/server/platform/http";
import { notFound } from "@/server/platform/errors";
import { getProductPhoto } from "@/server/platform/shop-products";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "public" }, async (context) => {
    const photo = getProductPhoto((await params).id, context.user);
    if (!photo) throw notFound("Foto");
    return new Response(photo.bytes as BodyInit, {
      headers: { "Content-Type": photo.mime, "Content-Disposition": "inline", "Cache-Control": photo.isPublic ? "public, max-age=300" : "private, no-store" },
    });
  });
}

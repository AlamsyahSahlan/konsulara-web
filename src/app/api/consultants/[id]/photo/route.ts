import { handle } from "@/server/platform/http";
import { notFound } from "@/server/platform/errors";
import { getPhoto } from "@/server/platform/consultants";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  return handle(request, { access: "public" }, async (context) => {
    const photo = await getPhoto((await params).id, context.user);
    if (!photo) throw notFound("Foto");
    return new Response(photo.bytes as BodyInit, {
      headers: { "Content-Type": photo.mime, "Content-Disposition": "inline", "Cache-Control": photo.isPublic ? "public, max-age=300" : "private, no-store" },
    });
  });
}

import { buildDigitalFile } from "@/server/platform/digital-files";
import { handle, requireUser } from "@/server/platform/http";
import { notFound } from "@/server/platform/errors";
import { authorizeDownload } from "@/server/platform/product-orders";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  return handle(request, { access: "user" }, async (context) => {
    const { id, file } = await params;
    const user = requireUser(context);
    context.limit(`download:${user.id}`, 30, 3600000);
    const meta = authorizeDownload(user, id, file);
    const built = await buildDigitalFile(meta.slug);
    if (!built) throw notFound("Berkas");
    return new Response(Buffer.from(built.body), {
      headers: { "Content-Type": built.contentType, "Content-Disposition": `attachment; filename="${built.filename}"` },
    });
  });
}

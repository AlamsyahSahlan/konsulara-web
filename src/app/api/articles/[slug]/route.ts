import { handle } from "@/server/platform/http";
import { notFound } from "@/server/platform/errors";
import { getPublished } from "@/server/platform/articles";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(request, { access: "public" }, async () => {
    const article = getPublished((await params).slug);
    if (!article) throw notFound("Artikel");
    return { article };
  });
}

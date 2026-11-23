import { handle, requireUser } from "@/server/platform/http";
import { articleSchema, deleteArticle, saveArticle } from "@/server/platform/articles";
import { permanentDeleteSchema } from "@/server/platform/admin-policy";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(articleSchema, 64 * 1024);
    return { article: saveArticle(requireUser(context), input, (await params).id) };
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    deleteArticle(requireUser(context), (await params).id, await context.json(permanentDeleteSchema));
    return { ok: true };
  });
}

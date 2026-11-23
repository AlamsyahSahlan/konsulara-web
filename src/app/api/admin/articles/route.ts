import { handle, requireUser } from "@/server/platform/http";
import { articleSchema, listAll, saveArticle } from "@/server/platform/articles";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, () => ({ articles: listAll() }));
}

export async function POST(request: Request) {
  return handle(request, { access: "admin", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(articleSchema, 64 * 1024);
    return { article: saveArticle(requireUser(context), input) };
  });
}

import { handle } from "@/server/platform/http";
import { listPublished } from "@/server/platform/articles";

// Artikel tambahan yang diterbitkan admin; artikel bawaan ada di kode.
export async function GET(request: Request) {
  return handle(request, { access: "public" }, () => ({ articles: listPublished() }));
}

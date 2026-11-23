import { handle } from "@/server/platform/http";
import { overview } from "@/server/platform/admin";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, () => ({ overview: overview() }));
}

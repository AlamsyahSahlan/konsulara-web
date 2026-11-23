import { handle } from "@/server/platform/http";
import { listServices } from "@/server/platform/services";

export async function GET(request: Request) {
  return handle(request, { access: "public" }, () => ({ services: listServices() }));
}

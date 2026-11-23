import { handle } from "@/server/platform/http";
import { clearedCookie, logoutToken } from "@/server/platform/auth";

export async function POST(request: Request) {
  return handle(request, { access: "public", mutate: true }, (context) => {
    logoutToken(context.token);
    context.setCookie(clearedCookie(context.secure));
    return { ok: true };
  });
}

import { clientIp } from "@/server/http/rate-limit";
import { handle } from "@/server/platform/http";
import { loginSchema, loginUser, sessionCookie } from "@/server/platform/auth";

export async function POST(request: Request) {
  return handle(request, { access: "public", mutate: true }, async (context) => {
    const input = await context.json(loginSchema);
    const { user, token } = await loginUser(input, clientIp(request));
    context.setCookie(sessionCookie(token, context.secure));
    return { user };
  });
}

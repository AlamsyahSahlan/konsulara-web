import { clientIp } from "@/server/http/rate-limit";
import { handle } from "@/server/platform/http";
import { registerSchema, registerUser, sessionCookie } from "@/server/platform/auth";

export async function POST(request: Request) {
  return handle(request, { access: "public", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(registerSchema);
    const { user, token } = await registerUser(input, clientIp(request));
    context.setCookie(sessionCookie(token, context.secure));
    return { user };
  });
}

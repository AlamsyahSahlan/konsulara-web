import { handle, requireUser } from "@/server/platform/http";
import { changePassword, changePasswordSchema, sessionCookie } from "@/server/platform/auth";

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const user = requireUser(context);
    context.limit(`password:${user.id}`, 5, 15 * 60000);
    const input = await context.json(changePasswordSchema);
    const token = await changePassword(user, context.token, input);
    context.setCookie(sessionCookie(token, context.secure));
    return { ok: true };
  });
}

import { clientIp } from "@/server/http/rate-limit";
import { confirmPasswordReset, resetPasswordSchema } from "@/server/platform/auth";
import { handle } from "@/server/platform/http";

export async function POST(request: Request) {
  return handle(request, { access: "public", mutate: true }, async (context) => {
    const input = await context.json(resetPasswordSchema);
    await confirmPasswordReset(input, clientIp(request));
    return { ok: true };
  });
}

import { clientIp } from "@/server/http/rate-limit";
import { forgotPasswordSchema, requestPasswordReset } from "@/server/platform/auth";
import { handle } from "@/server/platform/http";

export async function POST(request: Request) {
  return handle(request, { access: "public", mutate: true }, async (context) => {
    const input = await context.json(forgotPasswordSchema);
    return requestPasswordReset(input, clientIp(request));
  });
}

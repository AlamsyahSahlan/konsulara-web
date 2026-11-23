import { z } from "zod";

import { handle, requireUser } from "@/server/platform/http";
import { clearedCookie, deleteAccount, updateProfile, updateProfileSchema } from "@/server/platform/auth";

export async function PATCH(request: Request) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const input = await context.json(updateProfileSchema);
    return { user: updateProfile(requireUser(context), input) };
  });
}

export async function DELETE(request: Request) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const user = requireUser(context);
    context.limit(`delete-account:${user.id}`, 3, 15 * 60000);
    const { password } = await context.json(z.strictObject({ password: z.string().min(1).max(128) }));
    await deleteAccount(user, password);
    context.setCookie(clearedCookie(context.secure));
    return { ok: true };
  });
}

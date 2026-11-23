import { handle, requireUser } from "@/server/platform/http";
import { setUserStatus, userStatusSchema } from "@/server/platform/admin";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(userStatusSchema);
    return { user: setUserStatus(requireUser(context), (await params).id, input) };
  });
}

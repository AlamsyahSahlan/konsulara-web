import { handle, requireUser } from "@/server/platform/http";
import { getConversation } from "@/server/platform/chat";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user" }, async (context) => ({ conversation: getConversation(requireUser(context), (await params).id) }));
}

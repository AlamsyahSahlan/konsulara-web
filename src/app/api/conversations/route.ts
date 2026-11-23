import { handle, requireUser } from "@/server/platform/http";
import { listConversations } from "@/server/platform/chat";

export async function GET(request: Request) {
  return handle(request, { access: "user" }, (context) => ({ conversations: listConversations(requireUser(context)) }));
}

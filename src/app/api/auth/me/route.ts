import { handle } from "@/server/platform/http";
import { unreadCount } from "@/server/platform/notify";

export async function GET(request: Request) {
  return handle(request, { access: "public" }, (context) => ({
    user: context.user,
    unread: context.user ? unreadCount(context.user.id) : 0,
  }));
}

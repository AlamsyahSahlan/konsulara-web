import { z } from "zod";

import { handle, requireUser } from "@/server/platform/http";
import { listNotifications, markRead, unreadCount } from "@/server/platform/notify";

export async function GET(request: Request) {
  return handle(request, { access: "user" }, (context) => {
    const user = requireUser(context);
    return { notifications: listNotifications(user.id), unread: unreadCount(user.id) };
  });
}

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const { id } = await context.json(z.strictObject({ id: z.union([z.literal("all"), z.string().min(1).max(60)]) }));
    const user = requireUser(context);
    markRead(user.id, id);
    return { unread: unreadCount(user.id) };
  });
}

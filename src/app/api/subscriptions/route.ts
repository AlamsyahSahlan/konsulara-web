import { z } from "zod";

import { handle, requireUser } from "@/server/platform/http";
import { getMySubscription, startSubscription } from "@/server/platform/subscriptions";

const emptySchema = z.strictObject({});

export async function GET(request: Request) {
  return handle(request, { access: "public" }, (context) => ({
    subscription: context.user ? getMySubscription(context.user) : null,
  }));
}

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    await context.json(emptySchema);
    return { subscription: startSubscription(requireUser(context)) };
  });
}

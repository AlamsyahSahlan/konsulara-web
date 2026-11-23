import { handle, requireUser } from "@/server/platform/http";
import { cancelMySubscription } from "@/server/platform/subscriptions";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "user", mutate: true }, async (context) => ({
    subscription: cancelMySubscription(requireUser(context), (await params).id),
  }));
}

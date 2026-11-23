import { z } from "zod";

import { handle, requireUser } from "@/server/platform/http";
import { listMessages, messageSchema, postMessage } from "@/server/platform/chat";

type Params = { params: Promise<{ id: string }> };

// Klien memanggil ini berkala (polling) dengan ?after=<id pesan terakhir>.
export async function GET(request: Request, { params }: Params) {
  return handle(request, { access: "user" }, async (context) => {
    const { after } = context.query(z.object({ after: z.coerce.number().int().min(0).optional() }));
    return listMessages(requireUser(context), (await params).id, after ?? 0);
  });
}

export async function POST(request: Request, { params }: Params) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const user = requireUser(context);
    context.limit(`chat:${user.id}`, 20, 60000);
    const { text } = await context.json(messageSchema);
    return { message: postMessage(user, (await params).id, text) };
  });
}

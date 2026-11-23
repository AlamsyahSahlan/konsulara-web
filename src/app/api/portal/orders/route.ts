import { z } from "zod";

import { handle, requireUser } from "@/server/platform/http";
import { listForOperator } from "@/server/platform/orders";

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => {
    const { consultantId } = context.query(z.object({ consultantId: z.string().max(80).optional() }));
    return { orders: listForOperator(requireUser(context), consultantId) };
  });
}

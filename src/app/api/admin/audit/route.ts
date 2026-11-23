import { z } from "zod";

import { handle } from "@/server/platform/http";
import { listAudit } from "@/server/platform/admin";

const querySchema = z.object({ q: z.string().max(80).optional() });

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const { q } = context.query(querySchema);
    return { audit: listAudit(100, q) };
  });
}

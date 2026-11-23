import { z } from "zod";

import { handle } from "@/server/platform/http";
import { listUsers } from "@/server/platform/admin";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const { q } = context.query(z.object({ q: z.string().max(80).optional() }));
    return { users: listUsers(q) };
  });
}

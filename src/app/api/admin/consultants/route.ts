import { z } from "zod";

import { handle } from "@/server/platform/http";
import { listForAdmin } from "@/server/platform/consultants";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const { status } = context.query(z.object({ status: z.enum(["pending", "verified", "rejected", "suspended", "archived"]).optional() }));
    return { consultants: listForAdmin(status) };
  });
}

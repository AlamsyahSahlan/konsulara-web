import { z } from "zod";

import { handle } from "@/server/platform/http";
import { listReports } from "@/server/platform/reports";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const { status } = context.query(z.object({ status: z.enum(["open", "resolved", "dismissed"]).optional() }));
    return { reports: listReports(status) };
  });
}

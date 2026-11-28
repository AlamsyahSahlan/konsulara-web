import { z } from "zod";

import { listPayoutsForAdmin, processScheduledAutoPayouts } from "@/server/platform/escrow";
import { handle, requireUser } from "@/server/platform/http";

const querySchema = z.strictObject({
  status: z.enum(["diproses", "terkirim", "ditolak"]).optional(),
});

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const { status } = context.query(querySchema);
    return { payouts: listPayoutsForAdmin(requireUser(context), status) };
  });
}

export async function POST(request: Request) {
  return handle(request, { access: "admin", mutate: true }, (context) => ({
    batch: processScheduledAutoPayouts(requireUser(context)),
  }));
}

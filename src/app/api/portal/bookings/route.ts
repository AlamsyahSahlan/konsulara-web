import { z } from "zod";

import { handle, requireUser } from "@/server/platform/http";
import { listForConsultant } from "@/server/platform/bookings";

// Konsultan nyata melihat permintaannya sendiri; admin (operator) memilih satu profil contoh lewat ?consultantId=.
export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => {
    const { consultantId } = context.query(z.object({ consultantId: z.string().max(80).optional() }));
    return { bookings: listForConsultant(requireUser(context), consultantId) };
  });
}

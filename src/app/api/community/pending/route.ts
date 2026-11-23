import { z } from "zod";

import { CATEGORIES } from "@/features/sinara/categories";
import { findConsultant } from "@/features/sinara/consultants";
import { handle, requireUser } from "@/server/platform/http";
import { getByOwner } from "@/server/platform/consultants";
import { pendingForConsultant } from "@/server/platform/community";

// Pertanyaan yang menunggu jawaban. Konsultan nyata memakai bidang miliknya; admin memilih profil contoh lewat ?consultantId=.
export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => {
    const user = requireUser(context);
    if (user.role === "admin") {
      const { consultantId } = context.query(z.object({ consultantId: z.string().max(80) }));
      const demo = findConsultant(consultantId);
      return { pending: demo ? pendingForConsultant(demo.id, demo.categories) : [] };
    }
    const own = getByOwner(user.id);
    if (!own || own.status !== "verified") return { pending: [] };
    return { pending: pendingForConsultant(own.id, own.categories.filter((id) => CATEGORIES.some((item) => item.id === id))) };
  });
}

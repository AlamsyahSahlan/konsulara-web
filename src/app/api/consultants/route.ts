import { handle } from "@/server/platform/http";
import { z } from "zod";
import { listPublicConsultants, listVerified } from "@/server/platform/consultants";

export async function GET(request: Request) {
  return handle(request, { access: "public" }, (context) => {
    const { includeDemo } = context.query(z.object({ includeDemo: z.literal("1").optional() }));
    return { consultants: includeDemo ? listPublicConsultants() : listVerified() };
  });
}

import { handle } from "@/server/platform/http";
import { notFound } from "@/server/platform/errors";
import { getRecord, resolveBookable } from "@/server/platform/consultants";
import { listReviews } from "@/server/platform/reviews";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "public" }, async (context) => {
    const id = (await params).id;
    const record = getRecord(id);
    const ownerOrAdmin = context.user && (context.user.role === "admin" || context.user.id === record?.ownerUserId);
    if (!record || (!resolveBookable(id) && !ownerOrAdmin)) throw notFound("Konsultan");
    return { reviews: listReviews(id) };
  });
}

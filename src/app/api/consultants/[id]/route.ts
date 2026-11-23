import { handle } from "@/server/platform/http";
import { notFound } from "@/server/platform/errors";
import { getRecord, resolveBookable, toPublic } from "@/server/platform/consultants";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  return handle(request, { access: "public" }, async (context) => {
    const id = (await params).id;
    const available = resolveBookable(id);
    if (available) return { consultant: available, bookable: true };
    const record = getRecord(id);
    const canSeeAny = context.user && (context.user.role === "admin" || context.user.id === record?.ownerUserId);
    if (!record || !canSeeAny) throw notFound("Konsultan");
    return { consultant: toPublic(record), bookable: false };
  });
}

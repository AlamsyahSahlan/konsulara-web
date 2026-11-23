import { handle, requireUser } from "@/server/platform/http";
import { consultantDeleteSchema, decideConsultant, removeConsultant, reviewActionSchema } from "@/server/platform/consultants";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    const input = await context.json(reviewActionSchema);
    return { consultant: decideConsultant(requireUser(context), (await params).id, input) };
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    removeConsultant(requireUser(context), (await params).id, await context.json(consultantDeleteSchema));
    return { ok: true };
  });
}

import { handle, requireUser } from "@/server/platform/http";
import { saveService, serviceInputSchema } from "@/server/platform/services";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => (
    { service: saveService(requireUser(context), await context.json(serviceInputSchema), (await params).id) }
  ));
}

import { permanentDeleteSchema } from "@/server/platform/admin-policy";
import { handle, requireUser } from "@/server/platform/http";
import { deleteService, saveService, serviceInputSchema } from "@/server/platform/services";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => (
    { service: saveService(requireUser(context), await context.json(serviceInputSchema), (await params).id) }
  ));
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "admin", mutate: true }, async (context) => {
    deleteService(requireUser(context), (await params).id, await context.json(permanentDeleteSchema));
    return { ok: true };
  });
}

import { handle, requireUser } from "@/server/platform/http";
import { listOwnedServices, saveService, serviceInputSchema } from "@/server/platform/services";

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => ({ services: listOwnedServices(requireUser(context)) }));
}

export async function POST(request: Request) {
  return handle(request, { access: "consultant", mutate: true, status: 201 }, async (context) => (
    { service: saveService(requireUser(context), await context.json(serviceInputSchema)) }
  ));
}

import { handle, requireUser } from "@/server/platform/http";
import { listServices, saveService, serviceInputSchema } from "@/server/platform/services";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, () => ({ services: listServices(true) }));
}

export async function POST(request: Request) {
  return handle(request, { access: "admin", mutate: true, status: 201 }, async (context) => (
    { service: saveService(requireUser(context), await context.json(serviceInputSchema)) }
  ));
}

import { handle, requireUser } from "@/server/platform/http";
import { demoVisibilitySchema, getDemoSettings, setDemoVisibility } from "@/server/platform/demo-consultants";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, () => getDemoSettings());
}

export async function PUT(request: Request) {
  return handle(request, { access: "admin", mutate: true }, async (context) => (
    setDemoVisibility(requireUser(context), await context.json(demoVisibilitySchema))
  ));
}

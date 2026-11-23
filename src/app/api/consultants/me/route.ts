import { handle } from "@/server/platform/http";
import { applicationSchema, getByOwner, saveApplication } from "@/server/platform/consultants";

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => ({ consultant: getByOwner(context.user!.id) ?? null }));
}

export async function PUT(request: Request) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    const input = await context.json(applicationSchema);
    return { consultant: saveApplication(context.user!, input) };
  });
}

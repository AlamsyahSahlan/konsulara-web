import { getByOwner, getConsultantSettings, consultantSettingsSchema, saveConsultantSettings } from "@/server/platform/consultants";
import { handle, requireUser } from "@/server/platform/http";

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => {
    const own = getByOwner(requireUser(context).id);
    return { settings: own ? getConsultantSettings(own.id) : null };
  });
}

export async function PUT(request: Request) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => ({
    settings: saveConsultantSettings(requireUser(context), await context.json(consultantSettingsSchema)),
  }));
}

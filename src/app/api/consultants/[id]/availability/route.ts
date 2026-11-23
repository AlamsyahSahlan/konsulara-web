import { handle } from "@/server/platform/http";
import { takenSlots } from "@/server/platform/bookings";
import { resolveBookable } from "@/server/platform/consultants";
import { notFound } from "@/server/platform/errors";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "public" }, async () => {
    const id = (await params).id;
    if (!resolveBookable(id)) throw notFound("Konsultan");
    return { taken: takenSlots(id) };
  });
}

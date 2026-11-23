import { handle, requireUser } from "@/server/platform/http";
import { getBooking } from "@/server/platform/bookings";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user" }, async (context) => ({ booking: getBooking(requireUser(context), (await params).id) }));
}

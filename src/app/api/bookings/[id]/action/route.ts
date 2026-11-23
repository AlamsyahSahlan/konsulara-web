import { handle, requireUser } from "@/server/platform/http";
import { actOnBooking, bookingActionSchema } from "@/server/platform/bookings";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user", mutate: true }, async (context) => {
    const input = await context.json(bookingActionSchema);
    return { booking: actOnBooking(requireUser(context), (await params).id, input) };
  });
}

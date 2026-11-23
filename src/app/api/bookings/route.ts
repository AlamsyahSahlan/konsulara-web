import { handle, requireUser } from "@/server/platform/http";
import { bookingCreateSchema, createBooking, listMine } from "@/server/platform/bookings";

export async function GET(request: Request) {
  return handle(request, { access: "user" }, (context) => ({ bookings: listMine(requireUser(context)) }));
}

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(bookingCreateSchema);
    return { booking: createBooking(requireUser(context), input) };
  });
}

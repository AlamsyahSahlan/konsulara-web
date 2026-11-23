import { handle, requireUser } from "@/server/platform/http";
import { listBookingsForAdmin } from "@/server/platform/bookings";
import { listOrdersForAdmin } from "@/server/platform/orders";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const admin = requireUser(context);
    return { bookings: listBookingsForAdmin(admin), orders: listOrdersForAdmin(admin) };
  });
}

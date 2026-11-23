import { handle, requireUser } from "@/server/platform/http";
import { listInvoices } from "@/server/platform/invoices";

export async function GET(request: Request) {
  return handle(request, { access: "user" }, (context) => ({ invoices: listInvoices(requireUser(context)) }));
}

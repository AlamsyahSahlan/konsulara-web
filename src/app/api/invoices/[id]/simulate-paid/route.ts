import { handle, requireUser } from "@/server/platform/http";
import { simulatePaid } from "@/server/platform/invoices";

// Hanya aktif pada PAYMENT_MODE=simulated. Gateway nyata akan memanggil webhook server, bukan tombol pengguna.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user", mutate: true }, async (context) => ({
    invoice: simulatePaid(requireUser(context), (await params).id),
  }));
}

import { handle } from "@/server/platform/http";
import { dispatchPending, hasDeliveryProvider, listOutbox } from "@/server/platform/notify";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, () => ({
    outbox: listOutbox(),
    providers: { email: hasDeliveryProvider("email"), whatsapp: hasDeliveryProvider("whatsapp") },
  }));
}

export async function POST(request: Request) {
  return handle(request, { access: "admin", mutate: true }, async () => {
    const result = await dispatchPending(50, true);
    return {
      ...result,
      outbox: listOutbox(),
      providers: { email: hasDeliveryProvider("email"), whatsapp: hasDeliveryProvider("whatsapp") },
    };
  });
}

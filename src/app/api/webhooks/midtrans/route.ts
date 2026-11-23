import { z } from "zod";

import { readJsonBody } from "@/server/http/json-body";
import { ensurePlatformReady, flushPlatformWrites, getDb } from "@/server/platform/db";
import { forbidden, notFound } from "@/server/platform/errors";
import { toPlatformError } from "@/server/platform/http";
import { cancelUnpaidInvoice, findInvoiceByNumber, markInvoicePaidInternal } from "@/server/platform/invoices";
import { verifyMidtransSignature } from "@/server/platform/payments";

const midtransWebhookSchema = z.object({
  order_id: z.string().min(3).max(80),
  status_code: z.string().min(3).max(10),
  gross_amount: z.string().min(1).max(30),
  signature_key: z.string().min(32).max(256),
  transaction_status: z.string().min(2).max(40),
  fraud_status: z.string().optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    await ensurePlatformReady({ forceSync: true });
    const raw = await readJsonBody(request, 32 * 1024);
    const parsed = midtransWebhookSchema.safeParse(raw);
    if (!parsed.success) return Response.json({ error: { code: "INVALID_INPUT", message: "Payload notifikasi tidak valid." } }, { status: 422 });
    const body = parsed.data;
    const valid = verifyMidtransSignature({
      orderId: body.order_id,
      statusCode: body.status_code,
      grossAmount: body.gross_amount,
      signatureKey: body.signature_key,
    });
    if (!valid) throw forbidden("Tanda tangan pemberitahuan pembayaran tidak sah.");

    const invoice = findInvoiceByNumber(body.order_id);
    if (!invoice) throw notFound("Invoice");
    const grossNumeric = Math.round(Number(body.gross_amount));
    if (!Number.isFinite(grossNumeric) || grossNumeric !== invoice.amount_idr) {
      throw forbidden("Nominal pembayaran tidak cocok dengan nilai tagihan.");
    }

    const tx = body.transaction_status;
    const fraudOk = !body.fraud_status || body.fraud_status === "accept";
    if ((tx === "settlement" || (tx === "capture" && fraudOk)) && invoice.status === "belum_dibayar") {
      markInvoicePaidInternal(invoice, null, "midtrans");
    } else if ((tx === "expire" || tx === "cancel" || tx === "deny") && invoice.status === "belum_dibayar") {
      cancelUnpaidInvoice(getDb(), invoice.kind, invoice.ref_id);
    }
    await flushPlatformWrites();
    return Response.json({ ok: true });
  } catch (error) {
    const failure = toPlatformError(error, "midtrans-webhook");
    return Response.json({ error: { code: failure.code, message: failure.message } }, { status: failure.status });
  }
}

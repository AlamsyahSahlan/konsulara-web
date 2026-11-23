import { handle, requireUser } from "@/server/platform/http";
import { buildInvoicePdf } from "@/server/platform/invoice-pdf";
import { getInvoiceForPdf } from "@/server/platform/invoices";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  return handle(request, { access: "user" }, async (context) => {
    const detail = getInvoiceForPdf(requireUser(context), (await params).id);
    const pdf = await buildInvoicePdf(detail);
    return new Response(pdf.bytes as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${pdf.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}

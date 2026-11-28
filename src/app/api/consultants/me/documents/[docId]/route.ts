import { getConsultantDocumentFile, removeConsultantDocument } from "@/server/platform/consultants";
import { handle, requireUser } from "@/server/platform/http";

type Params = { params: Promise<{ docId: string }> };

export async function GET(request: Request, { params }: Params) {
  return handle(request, { access: "consultant" }, async (context) => {
    const doc = await getConsultantDocumentFile(requireUser(context), (await params).docId);
    return new Response(doc.bytes as BodyInit, {
      headers: {
        "Content-Type": doc.mime,
        "Content-Disposition": `attachment; filename="${doc.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return handle(request, { access: "consultant", mutate: true }, async (context) => {
    await removeConsultantDocument(requireUser(context), (await params).docId);
    return { ok: true };
  });
}

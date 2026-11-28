import { addConsultantDocument, documentMetaQuerySchema, getByOwner, listConsultantDocuments } from "@/server/platform/consultants";
import { PlatformError } from "@/server/platform/errors";
import { handle, readBinaryBody, requireUser } from "@/server/platform/http";

const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export async function GET(request: Request) {
  return handle(request, { access: "consultant" }, (context) => {
    const own = getByOwner(requireUser(context).id);
    return { documents: own ? listConsultantDocuments(own.id) : [] };
  });
}

export async function POST(request: Request) {
  return handle(request, { access: "consultant", mutate: true, status: 201 }, async (context) => {
    const contentType = request.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!ALLOWED_TYPES.includes(contentType)) {
      throw new PlatformError("UNSUPPORTED_MEDIA_TYPE", "Dokumen harus berformat PDF, PNG, JPEG, atau WebP.");
    }
    const meta = context.query(documentMetaQuerySchema);
    const bytes = await readBinaryBody(request, 1024 * 1024);
    return { document: await addConsultantDocument(requireUser(context), meta, bytes) };
  });
}

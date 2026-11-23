import { exportDatabaseBackup } from "@/server/platform/admin";
import { handle, requireUser } from "@/server/platform/http";

export async function GET(request: Request) {
  return handle(request, { access: "admin" }, (context) => {
    const backup = exportDatabaseBackup(requireUser(context));
    return new Response(backup.bytes as BodyInit, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${backup.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}

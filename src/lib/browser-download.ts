"use client";
import { apiErrorSchema } from "@/features/api/api-contract";
import { TaskClientError } from "@/features/tasks/task-client";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = filename;
    document.body.appendChild(anchor);
    try { anchor.click(); } finally { anchor.remove(); }
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

export async function fetchPdf(url: string, init: Pick<RequestInit, "method" | "body" | "headers"> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store", signal: controller.signal });
    if (!response.ok) {
      const error = apiErrorSchema.safeParse(await response.json());
      if (!error.success) throw new TaskClientError("INVALID_RESPONSE", "Respons ekspor tidak sesuai kontrak.");
      throw new TaskClientError(error.data.error.code, error.data.error.message);
    }
    if (!response.headers.get("content-type")?.startsWith("application/pdf")) throw new TaskClientError("INVALID_PDF", "Server tidak mengirim berkas PDF.");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 8 * 1024 * 1024 || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new TaskClientError("INVALID_PDF", "Berkas PDF tidak valid atau terlalu besar.");
    return new Blob([bytes], { type: "application/pdf" });
  } catch (error) {
    if (error instanceof TaskClientError) throw error;
    throw new TaskClientError("PDF_DOWNLOAD_FAILED", "Unduhan PDF gagal atau melewati 30 detik. Periksa koneksi dan muat ulang halaman.");
  } finally { clearTimeout(timer); }
}

const PPTX_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export async function fetchPptx(url: string, init: Pick<RequestInit, "method" | "body" | "headers"> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store", signal: controller.signal });
    if (!response.ok) {
      const error = apiErrorSchema.safeParse(await response.json());
      if (!error.success) throw new TaskClientError("INVALID_RESPONSE", "Respons ekspor tidak sesuai kontrak.");
      throw new TaskClientError(error.data.error.code, error.data.error.message);
    }
    if (response.headers.get("content-type") !== PPTX_TYPE) throw new TaskClientError("INVALID_PPTX", "Server tidak mengirim berkas PPT.");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 16 * 1024 * 1024 || new TextDecoder().decode(bytes.slice(0, 2)) !== "PK") throw new TaskClientError("INVALID_PPTX", "Berkas PPT tidak valid atau terlalu besar.");
    return new Blob([bytes], { type: PPTX_TYPE });
  } catch (error) {
    if (error instanceof TaskClientError) throw error;
    throw new TaskClientError("PPTX_DOWNLOAD_FAILED", "Unduhan PPT gagal atau melewati 30 detik. Periksa koneksi dan muat ulang halaman.");
  } finally { clearTimeout(timer); }
}

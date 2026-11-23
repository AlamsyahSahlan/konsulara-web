import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

import { INVOICE_STATUS_LABEL } from "@/features/platform/format";
import { formatRupiah } from "@/features/sinara/consultants";
import type { InvoiceView } from "@/server/platform/invoices";

function sanitizeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "-");
}

function wrapText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const words = sanitizeAscii(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ["-"];
}

function formatDateId(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const KIND_LABEL: Record<InvoiceView["kind"], string> = {
  booking: "Sesi Konsultasi Bisnis",
  order: "Pesanan Jasa Konsultan",
  product: "Pembelian Toko Konsulara",
  subscription: "Langganan Konsulara Plus (30 Hari)",
};

export async function buildInvoicePdf(input: {
  invoice: InvoiceView;
  buyerName: string;
  buyerEmail: string;
}): Promise<{ filename: string; bytes: Uint8Array }> {
  const { invoice, buyerName, buyerEmail } = input;
  const doc = await PDFDocument.create();
  doc.setTitle(`Kuitansi ${invoice.number} - Konsulara`);
  doc.setAuthor("Konsulara Platform");

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const width = 595;
  const height = 842;
  const margin = 52;
  const contentWidth = width - margin * 2;
  const page = doc.addPage([width, height]);

  const brandNavy = rgb(0.07, 0.2, 0.35);
  const goldAccent = rgb(0.79, 0.59, 0.17);
  const darkText = rgb(0.08, 0.11, 0.18);
  const mutedText = rgb(0.35, 0.4, 0.48);
  const softBg = rgb(0.95, 0.96, 0.98);
  const borderGray = rgb(0.84, 0.86, 0.9);

  // Header pita atas
  page.drawRectangle({ x: 0, y: height - 108, width, height: 108, color: brandNavy });
  page.drawText("KONSULARA", { x: margin, y: height - 52, size: 22, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Platform Konsultasi & Pendampingan Bisnis", { x: margin, y: height - 72, size: 10, font: regular, color: rgb(0.88, 0.91, 0.96) });

  const statusText = (INVOICE_STATUS_LABEL[invoice.status] ?? invoice.status).toUpperCase();
  const badgeWidth = bold.widthOfTextAtSize(statusText, 10) + 24;
  page.drawRectangle({ x: width - margin - badgeWidth, y: height - 64, width: badgeWidth, height: 24, color: goldAccent });
  page.drawText(statusText, { x: width - margin - badgeWidth + 12, y: height - 56, size: 10, font: bold, color: darkText });

  let y = height - 148;
  page.drawText(invoice.status === "dibayar" ? "BUKTI PEMBAYARAN / KUITANSI" : "TAGIHAN PEMBAYARAN (INVOICE)", {
    x: margin,
    y,
    size: 15,
    font: bold,
    color: brandNavy,
  });
  y -= 22;
  page.drawText(`Nomor Dokumen: ${sanitizeAscii(invoice.number)}`, { x: margin, y, size: 11, font: bold, color: darkText });

  // Kotak info pemesan & tanggal
  y -= 28;
  page.drawRectangle({ x: margin, y: y - 84, width: contentWidth, height: 92, color: softBg, borderColor: borderGray, borderWidth: 1 });
  const col2 = margin + contentWidth * 0.52;

  page.drawText("DITERBITKAN UNTUK", { x: margin + 14, y: y - 14, size: 8.5, font: bold, color: mutedText });
  page.drawText(sanitizeAscii(buyerName).slice(0, 44), { x: margin + 14, y: y - 30, size: 11, font: bold, color: darkText });
  page.drawText(sanitizeAscii(buyerEmail).slice(0, 48), { x: margin + 14, y: y - 46, size: 9.5, font: regular, color: mutedText });
  page.drawText(`Jenis Layanan: ${KIND_LABEL[invoice.kind]}`, { x: margin + 14, y: y - 66, size: 9.5, font: regular, color: darkText });

  page.drawText("RINCIAN WAKTU & METODE", { x: col2, y: y - 14, size: 8.5, font: bold, color: mutedText });
  page.drawText(`Dibuat: ${sanitizeAscii(formatDateId(invoice.createdAt))}`, { x: col2, y: y - 30, size: 9.5, font: regular, color: darkText });
  page.drawText(
    invoice.paidAt
      ? `Dibayar: ${sanitizeAscii(formatDateId(invoice.paidAt))}`
      : `Batas Bayar: ${sanitizeAscii(formatDateId(invoice.expiresAt))}`,
    { x: col2, y: y - 46, size: 9.5, font: regular, color: darkText },
  );
  page.drawText(`Metode: ${sanitizeAscii(invoice.methodLabel ?? "Belum dipilih")}`, { x: col2, y: y - 66, size: 9.5, font: regular, color: darkText });

  // Tabel rincian item
  y -= 118;
  page.drawRectangle({ x: margin, y: y - 26, width: contentWidth, height: 26, color: brandNavy });
  page.drawText("URAIAN TRANSAKSI", { x: margin + 12, y: y - 17, size: 9.5, font: bold, color: rgb(1, 1, 1) });
  page.drawText("JUMLAH (IDR)", { x: width - margin - 96, y: y - 17, size: 9.5, font: bold, color: rgb(1, 1, 1) });

  y -= 26;
  const descLines = wrapText(regular, invoice.description, 10.5, contentWidth - 140);
  const rowHeight = Math.max(44, descLines.length * 15 + 20);
  page.drawRectangle({ x: margin, y: y - rowHeight, width: contentWidth, height: rowHeight, borderColor: borderGray, borderWidth: 1 });
  descLines.forEach((line, index) => {
    page.drawText(line, { x: margin + 12, y: y - 20 - index * 15, size: 10.5, font: regular, color: darkText });
  });
  const amountFormatted = sanitizeAscii(formatRupiah(invoice.amountIdr));
  page.drawText(amountFormatted, { x: width - margin - 12 - bold.widthOfTextAtSize(amountFormatted, 11), y: y - 22, size: 11, font: bold, color: darkText });

  y -= rowHeight + 16;
  if (invoice.gatewayReference) {
    page.drawText(`Referensi Pembayaran: ${sanitizeAscii(invoice.gatewayReference)}`, { x: margin, y, size: 9.5, font: regular, color: mutedText });
  }
  if (invoice.refundedAt) {
    page.drawText(`Dana Dikembalikan: ${sanitizeAscii(formatDateId(invoice.refundedAt))}`, { x: margin, y: y - 16, size: 9.5, font: bold, color: brandNavy });
  }

  // Total kotak kanan
  const totalBoxWidth = 220;
  page.drawRectangle({ x: width - margin - totalBoxWidth, y: y - 42, width: totalBoxWidth, height: 48, color: softBg, borderColor: brandNavy, borderWidth: 1.2 });
  page.drawText("TOTAL TAGIHAN", { x: width - margin - totalBoxWidth + 14, y: y - 14, size: 9, font: bold, color: mutedText });
  page.drawText(amountFormatted, { x: width - margin - totalBoxWidth + 14, y: y - 32, size: 15, font: bold, color: brandNavy });

  // Catatan perlindungan & simulasi di bagian bawah
  y -= 92;
  const notes = [
    "Catatan Resmi Konsulara:",
    "1. Untuk sesi konsultasi dan jasa konsultan, dana pelanggan dilindungi di Rekening Bersama Konsulara sampai pekerjaan selesai.",
    "2. Dokumen ini diterbitkan otomatis secara elektronik sebagai bukti pencatatan transaksi pada aplikasi Konsulara.",
    invoice.simulated
      ? "3. STATUS SIMULASI: Pembayaran pada lingkungan prototipe ini bersifat simulasi (tidak ada perpindahan uang nyata)."
      : "3. Simpan dokumen ini sebagai arsip pembukuan usaha Anda.",
  ];
  for (const note of notes) {
    for (const line of wrapText(note.startsWith("Catatan") ? bold : regular, note, 9, contentWidth)) {
      page.drawText(line, { x: margin, y, size: 9, font: note.startsWith("Catatan") ? bold : regular, color: mutedText });
      y -= 13;
    }
    y -= 2;
  }

  const bytes = await doc.save();
  return { filename: `Kuitansi-${invoice.number}.pdf`, bytes };
}

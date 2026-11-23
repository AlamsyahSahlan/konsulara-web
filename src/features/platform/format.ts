const dateTime = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const timeOnly = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTime.format(date);
}

export function formatClock(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : timeOnly.format(date);
}

export const INVOICE_STATUS_LABEL: Record<string, string> = {
  belum_dibayar: "Belum dibayar",
  dibayar: "Dibayar (simulasi)",
  kedaluwarsa: "Kedaluwarsa",
  dikembalikan: "Dikembalikan (simulasi)",
  dibatalkan: "Dibatalkan",
};

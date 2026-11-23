import type { CategoryId } from "@/features/sinara/categories";
import { findService, type ServiceItem } from "@/features/sinara/services";

export type OrderStatus = "menunggu_pembayaran" | "menunggu" | "diproses" | "selesai" | "dibatalkan" | "ditolak" | "kedaluwarsa";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  menunggu_pembayaran: "Menunggu pembayaran",
  menunggu: "Menunggu konfirmasi konsultan",
  diproses: "Sedang diproses",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  ditolak: "Ditolak konsultan",
  kedaluwarsa: "Kedaluwarsa (belum dibayar)",
};

export type Order = {
  id: string;
  serviceId: string;
  consultantId: string;
  contactName: string;
  notes: string;
  priceIdr: number;
  status: OrderStatus;
  createdAt: string;
};

export type OrderDraft = { serviceId: string; contactName: string; notes: string };

export const ORDER_ACTIVE: readonly OrderStatus[] = ["menunggu_pembayaran", "menunggu", "diproses"];

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  menunggu_pembayaran: ["menunggu", "dibatalkan", "kedaluwarsa"],
  menunggu: ["diproses", "ditolak", "dibatalkan"],
  diproses: ["selesai", "dibatalkan"],
  selesai: [],
  dibatalkan: [],
  ditolak: [],
  kedaluwarsa: [],
};

export function validateOrder(draft: OrderDraft, resolve: (id: string) => ServiceItem | undefined = findService): string | null {
  if (!resolve(draft.serviceId)) return "Jasa tidak ditemukan atau sedang tidak tersedia.";
  const name = draft.contactName.trim();
  if (name.length < 2 || name.length > 60) return "Nama harus 2 sampai 60 karakter.";
  const notes = draft.notes.trim();
  if (notes.length < 10) return "Tulis kebutuhanmu minimal 10 karakter agar konsultan bisa bersiap.";
  if (notes.length > 600) return "Catatan maksimal 600 karakter.";
  return null;
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export type { CategoryId };

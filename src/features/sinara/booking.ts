import type { CategoryId } from "@/features/sinara/categories";
import { findCategory } from "@/features/sinara/categories";
import { findConsultant, type Channel, type Consultant } from "@/features/sinara/consultants";

// Logika murni untuk jadwal dan status janji. Dipakai server (validasi sebenarnya) dan klien (tampilan).
export type BookingStatus = "menunggu_pembayaran" | "menunggu" | "dikonfirmasi" | "selesai" | "dibatalkan" | "ditolak" | "kedaluwarsa";

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  menunggu: "Menunggu persetujuan konsultan",
  menunggu_pembayaran: "Disetujui — menunggu pembayaran",
  dikonfirmasi: "Dikonfirmasi",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  ditolak: "Ditolak konsultan",
  kedaluwarsa: "Kedaluwarsa (belum dibayar)",
};

export type Booking = {
  id: string;
  consultantId: string;
  categoryId: CategoryId | null;
  contactName: string;
  topic: string;
  channel: Channel;
  date: string;
  time: string;
  priceIdr: number;
  status: BookingStatus;
  createdAt: string;
};

export type BookingDraft = {
  consultantId: string;
  categoryId?: CategoryId | null;
  contactName: string;
  topic: string;
  channel: Channel;
  date: string;
  time: string;
};

export type DaySlots = { date: string; label: string; slots: string[] };
export type SlotRef = { consultantId: string; date: string; time: string; status: BookingStatus };

export const ACTIVE_STATUSES: readonly BookingStatus[] = ["menunggu_pembayaran", "menunggu", "dikonfirmasi"];

const TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  menunggu: ["menunggu_pembayaran", "ditolak", "dibatalkan"],
  menunggu_pembayaran: ["dikonfirmasi", "dibatalkan", "kedaluwarsa"],
  dikonfirmasi: ["selesai", "dibatalkan"],
  selesai: [],
  dibatalkan: [],
  ditolak: [],
  kedaluwarsa: [],
};

export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseSlot(date: string, time: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const clock = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match || !clock) return null;
  const result = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(clock[1]), Number(clock[2]));
  return toDateKey(result) === date ? result : null;
}

export function isSlotTaken(bookings: readonly SlotRef[], consultantId: string, date: string, time: string): boolean {
  return bookings.some((item) => item.consultantId === consultantId && item.date === date && item.time === time && ACTIVE_STATUSES.includes(item.status));
}

export function formatDateLabel(date: string): string {
  const parsed = parseSlot(date, "00:00");
  if (!parsed) return date;
  return parsed.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
}

export function isDayFull(
  bookings: readonly SlotRef[],
  consultantId: string,
  date: string,
  maxDailyBookings?: number,
): boolean {
  if (maxDailyBookings === undefined) return false;
  const activeCount = bookings.filter(
    (item) => item.consultantId === consultantId && item.date === date && ACTIVE_STATUSES.includes(item.status),
  ).length;
  return activeCount >= maxDailyBookings;
}

export function upcomingSlots(consultant: Consultant, bookings: readonly SlotRef[], now: Date = new Date(), days = 7): DaySlots[] {
  if (consultant.acceptingClients === false) return [];
  const blocked = new Set(consultant.blockedDates ?? []);
  const result: DaySlots[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    if (!consultant.days.includes(day.getDay())) continue;
    const date = toDateKey(day);
    if (blocked.has(date)) continue;
    if (isDayFull(bookings, consultant.id, date, consultant.maxDailyBookings)) continue;
    const slots = consultant.slots.filter((time) => {
      const start = parseSlot(date, time);
      return start !== null && start.getTime() > now.getTime() && !isSlotTaken(bookings, consultant.id, date, time);
    });
    if (slots.length > 0) result.push({ date, label: formatDateLabel(date), slots });
  }
  return result;
}

export function validateDraft(
  draft: BookingDraft,
  bookings: readonly SlotRef[],
  now: Date = new Date(),
  resolve: (id: string) => Consultant | undefined = findConsultant,
): string | null {
  const consultant = resolve(draft.consultantId);
  if (!consultant) return "Konsultan tidak ditemukan.";
  if (consultant.acceptingClients === false) {
    return consultant.pauseNote
      ? `Konsultan sedang istirahat menerima klien baru: ${consultant.pauseNote}`
      : "Konsultan sedang menutup sementara penerimaan klien baru.";
  }
  const name = draft.contactName.trim();
  if (name.length < 2 || name.length > 60) return "Nama harus 2 sampai 60 karakter.";
  const topic = draft.topic.trim();
  if (topic.length < 10) return "Ceritakan masalahmu minimal 10 karakter agar konsultan bisa bersiap.";
  if (topic.length > 600) return "Cerita masalah maksimal 600 karakter.";
  if (!["chat", "video", "telepon", "tatap-muka"].includes(draft.channel)) return "Pilih cara konsultasi.";
  if (draft.channel === "tatap-muka" && !consultant.inPerson) return "Konsultan ini belum menerima sesi tatap muka.";
  if (consultant.blockedDates?.includes(draft.date)) return "Konsultan sedang libur pada tanggal tersebut. Pilih tanggal lain.";
  const start = parseSlot(draft.date, draft.time);
  if (!start || !consultant.days.includes(start.getDay()) || !consultant.slots.includes(draft.time)) return "Jadwal yang dipilih tidak tersedia.";
  if (start.getTime() <= now.getTime()) return "Jadwal yang dipilih sudah lewat.";
  if (isSlotTaken(bookings, consultant.id, draft.date, draft.time)) return "Jadwal tersebut sudah dipesan. Pilih jadwal lain.";
  if (isDayFull(bookings, consultant.id, draft.date, consultant.maxDailyBookings)) {
    return "Kuota sesi harian konsultan pada tanggal tersebut sudah penuh. Pilih hari lain.";
  }
  if (draft.categoryId && !findCategory(draft.categoryId)) return "Bidang masalah tidak dikenal.";
  return null;
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

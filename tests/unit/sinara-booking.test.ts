import { describe, expect, it } from "vitest";

import {
  ACTIVE_STATUSES, canTransition, formatDateLabel, isSlotTaken, toDateKey, upcomingSlots, validateDraft,
  type BookingDraft, type SlotRef,
} from "@/features/sinara/booking";
import { findConsultant, type Consultant } from "@/features/sinara/consultants";

// Selasa, 27 Oktober 2026, 08:00 waktu setempat.
const NOW = new Date(2026, 9, 27, 8, 0);
const rina = findConsultant("rina-kusuma");
if (!rina) throw new Error("fixture");

const draft: BookingDraft = {
  consultantId: "rina-kusuma",
  categoryId: "keuangan",
  contactName: "Budi",
  topic: "Arus kas usaha saya sering kosong di akhir bulan.",
  channel: "chat",
  date: "2026-10-28",
  time: "09:00",
};

const taken = (overrides: Partial<SlotRef> = {}): SlotRef => ({ consultantId: "rina-kusuma", date: "2026-10-28", time: "09:00", status: "menunggu", ...overrides });

describe("jadwal", () => {
  it("menampilkan hanya hari praktik dan slot yang belum lewat", () => {
    expect(NOW.getDay()).toBe(2);
    const days = upcomingSlots(rina, [], NOW);
    expect(days.map((day) => day.date)).toEqual(["2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-11-02"]);
    expect(days[0].slots).toEqual(["09:00", "10:30", "13:00", "15:30"]);
    const afternoon = upcomingSlots(rina, [], new Date(2026, 9, 27, 13, 0));
    expect(afternoon[0].slots).toEqual(["15:30"]);
    const lateEvening = upcomingSlots(rina, [], new Date(2026, 9, 27, 18, 0));
    expect(lateEvening[0].date).toBe("2026-10-28");
  });

  it("slot yang sedang aktif disembunyikan, yang batal, ditolak, atau kedaluwarsa dibuka lagi", () => {
    for (const status of ACTIVE_STATUSES) {
      expect(isSlotTaken([taken({ status })], "rina-kusuma", "2026-10-28", "09:00")).toBe(true);
      expect(upcomingSlots(rina, [taken({ status })], NOW).find((day) => day.date === "2026-10-28")?.slots).not.toContain("09:00");
    }
    for (const status of ["dibatalkan", "ditolak", "kedaluwarsa", "selesai"] as const) {
      expect(isSlotTaken([taken({ status })], "rina-kusuma", "2026-10-28", "09:00")).toBe(false);
    }
  });

  it("slot milik konsultan lain tidak mengganggu", () => {
    expect(isSlotTaken([taken({ consultantId: "hendra-wijaya" })], "rina-kusuma", "2026-10-28", "09:00")).toBe(false);
  });

  it("format tanggal dan kunci tanggal", () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(formatDateLabel("2026-10-28")).toContain("28");
    expect(formatDateLabel("bukan-tanggal")).toBe("bukan-tanggal");
    expect(formatDateLabel("2026-02-31")).toBe("2026-02-31");
  });
});

describe("validateDraft", () => {
  it("menerima draf yang valid", () => {
    expect(validateDraft(draft, [], NOW)).toBeNull();
  });

  it.each([
    [{ consultantId: "tidak-ada" }, "Konsultan tidak ditemukan."],
    [{ contactName: " " }, "Nama harus"],
    [{ contactName: "x".repeat(61) }, "Nama harus"],
    [{ topic: "pendek" }, "minimal 10"],
    [{ topic: "x".repeat(601) }, "maksimal 600"],
    [{ channel: "surat" as never }, "cara konsultasi"],
    [{ date: "2026-10-31" }, "tidak tersedia"],
    [{ time: "09:15" }, "tidak tersedia"],
    [{ date: "2026-02-31" }, "tidak tersedia"],
    [{ categoryId: "aneh" as never }, "Bidang masalah"],
  ])("menolak draf tidak valid %#", (patch, message) => {
    expect(validateDraft({ ...draft, ...patch }, [], NOW)).toContain(message);
  });

  it("menolak jadwal yang sudah lewat dan yang sudah dipesan", () => {
    expect(validateDraft({ ...draft, date: "2026-10-27", time: "09:00" }, [], new Date(2026, 9, 27, 9, 30))).toContain("sudah lewat");
    expect(validateDraft(draft, [taken()], NOW)).toBe("Jadwal tersebut sudah dipesan. Pilih jadwal lain.");
    expect(validateDraft(draft, [taken({ status: "kedaluwarsa" })], NOW)).toBeNull();
  });

  it("dua konsultan berbeda dapat dipesan pada jam yang sama", () => {
    expect(validateDraft({ ...draft, consultantId: "hendra-wijaya", time: "10:00" }, [taken({ time: "10:00" })], NOW)).toBeNull();
  });

  it("memakai fungsi pencari konsultan yang diberikan (konsultan sungguhan)", () => {
    const real: Consultant = { ...rina, id: "k-nyata", real: true };
    const resolve = (id: string) => (id === "k-nyata" ? real : undefined);
    expect(validateDraft({ ...draft, consultantId: "k-nyata" }, [], NOW, resolve)).toBeNull();
    expect(validateDraft({ ...draft, consultantId: "rina-kusuma" }, [], NOW, resolve)).toBe("Konsultan tidak ditemukan.");
  });

  it("sesi tatap muka hanya untuk konsultan yang menerimanya", () => {
    const remoteOnly = { ...rina, id: "k-jauh", inPerson: false };
    expect(validateDraft({ ...draft, consultantId: "k-jauh", channel: "tatap-muka" }, [], NOW, () => remoteOnly)).toContain("tatap muka");
    expect(validateDraft({ ...draft, channel: "tatap-muka" }, [], NOW, () => ({ ...rina, inPerson: true }))).toBeNull();
  });
});

describe("status janji", () => {
  it("hanya mengizinkan transisi yang masuk akal", () => {
    expect(canTransition("menunggu", "menunggu_pembayaran")).toBe(true);
    expect(canTransition("menunggu", "ditolak")).toBe(true);
    expect(canTransition("menunggu", "dikonfirmasi")).toBe(false);
    expect(canTransition("menunggu", "selesai")).toBe(false);
    expect(canTransition("menunggu_pembayaran", "dikonfirmasi")).toBe(true);
    expect(canTransition("menunggu_pembayaran", "kedaluwarsa")).toBe(true);
    expect(canTransition("menunggu_pembayaran", "ditolak")).toBe(false);
    expect(canTransition("dikonfirmasi", "selesai")).toBe(true);
    expect(canTransition("dikonfirmasi", "ditolak")).toBe(false);
    expect(canTransition("selesai", "dibatalkan")).toBe(false);
    expect(canTransition("dibatalkan", "menunggu")).toBe(false);
    expect(canTransition("kedaluwarsa", "menunggu")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { validateDraft, type BookingDraft } from "@/features/sinara/booking";
import { CATEGORIES } from "@/features/sinara/categories";
import { SEED_QUESTIONS, validateQuestion } from "@/features/sinara/community";
import { filterConsultants } from "@/features/sinara/consultant-filter";
import { CONSULTANTS, findConsultant } from "@/features/sinara/consultants";
import { ORDER_ACTIVE, canTransitionOrder, validateOrder } from "@/features/sinara/orders";
import { SERVICES, findService, servicesByConsultant } from "@/features/sinara/services";

const NOW = new Date(2026, 9, 27, 8, 0);
const draft = { title: "Bagaimana cara menentukan harga?", body: "Saya baru mulai jualan dan bingung menentukan harga jual produk baru.", category: "keuangan" as const, askedBy: "Pemilik warung" };

describe("data komunitas awal", () => {
  it("13 pertanyaan unik, bidang valid, dan jawaban dari konsultan yang sesuai bidang", () => {
    expect(SEED_QUESTIONS).toHaveLength(13);
    expect(new Set(SEED_QUESTIONS.map((item) => item.id)).size).toBe(13);
    for (const question of SEED_QUESTIONS) {
      expect(CATEGORIES.some((item) => item.id === question.category)).toBe(true);
      expect(question.askedBy).toContain("(contoh)");
      expect(question.answers.length).toBeGreaterThanOrEqual(1);
      expect(question.answers.some((answer) => findConsultant(answer.consultantId)?.categories.includes(question.category))).toBe(true);
      for (const answer of question.answers) expect(answer.text.length).toBeGreaterThanOrEqual(20);
    }
    expect(JSON.stringify(SEED_QUESTIONS)).not.toMatch(/\bpasal\b|menurut (penelitian|survei)/i);
  });
});

describe("validateQuestion", () => {
  it("menolak masukan di luar batas", () => {
    expect(validateQuestion(draft)).toBeNull();
    expect(validateQuestion({ ...draft, title: "pendek" })).toContain("Judul");
    expect(validateQuestion({ ...draft, body: "pendek" })).toContain("Isi pertanyaan");
    expect(validateQuestion({ ...draft, body: "x".repeat(801) })).toContain("Isi pertanyaan");
    expect(validateQuestion({ ...draft, askedBy: "a" })).toContain("Nama tampilan");
    expect(validateQuestion({ ...draft, category: "hantu" as never })).toBe("Pilih bidang masalah.");
  });

  it("pertanyaan berisi niat menyakiti diri tidak dipublikasikan", () => {
    expect(validateQuestion({ ...draft, body: "Usaha saya hancur dan saya ingin bunuh diri sekarang juga." })).toBe("crisis");
    expect(validateQuestion({ ...draft, title: "Saya mau bunuh diri saja karena usaha" })).toBe("crisis");
  });
});

describe("jasa dan pesanan", () => {
  const service = findService("hitung-ulang-harga-pokok");
  if (!service) throw new Error("fixture");
  const input = { serviceId: service.id, contactName: "Budi", notes: "Saya ingin menghitung ulang harga produk kue." };

  it("katalog jasa valid: konsultan ada, bidang sesuai keahlian, id unik", () => {
    expect(SERVICES).toHaveLength(12);
    expect(new Set(SERVICES.map((item) => item.id)).size).toBe(12);
    for (const item of SERVICES) {
      const consultant = findConsultant(item.consultantId);
      expect(consultant?.categories.includes(item.category)).toBe(true);
      expect(item.priceIdr).toBeGreaterThan(0);
      expect(item.leadTimeDays).toBeGreaterThan(0);
      expect(item.deliverables.length).toBeGreaterThanOrEqual(3);
      expect(item.needs.length).toBeGreaterThanOrEqual(1);
    }
    expect(servicesByConsultant("siti-nurhaliza")).toHaveLength(3);
    expect(findService("tidak-ada")).toBeUndefined();
  });

  it("validasi pesanan", () => {
    expect(validateOrder(input)).toBeNull();
    expect(validateOrder({ ...input, serviceId: "x" })).toBe("Jasa tidak ditemukan atau sedang tidak tersedia.");
    expect(validateOrder({ ...input, contactName: "B" })).toContain("Nama");
    expect(validateOrder({ ...input, notes: "pendek" })).toContain("minimal 10");
    expect(validateOrder({ ...input, notes: "x".repeat(601) })).toContain("maksimal 600");
  });

  it("transisi status pesanan", () => {
    expect(canTransitionOrder("menunggu_pembayaran", "menunggu")).toBe(true);
    expect(canTransitionOrder("menunggu_pembayaran", "kedaluwarsa")).toBe(true);
    expect(canTransitionOrder("menunggu", "diproses")).toBe(true);
    expect(canTransitionOrder("menunggu", "selesai")).toBe(false);
    expect(canTransitionOrder("diproses", "ditolak")).toBe(false);
    expect(canTransitionOrder("selesai", "dibatalkan")).toBe(false);
    expect(ORDER_ACTIVE).toEqual(["menunggu_pembayaran", "menunggu", "diproses"]);
  });
});

describe("konsultasi tatap muka", () => {
  const base: BookingDraft = {
    consultantId: "rina-kusuma", categoryId: "keuangan", contactName: "Budi", topic: "Arus kas saya sering kosong di akhir bulan.",
    channel: "tatap-muka", date: "2026-10-28", time: "09:00",
  };

  it("hanya konsultan yang menerima tatap muka yang dapat dipesan dengan kanal itu", () => {
    expect(validateDraft(base, [], NOW)).toBeNull();
    expect(findConsultant("yoga-pratama")?.inPerson).toBeUndefined();
    const remote = { ...base, consultantId: "yoga-pratama", date: "2026-10-27", time: "13:00" };
    expect(validateDraft(remote, [], NOW)).toBe("Konsultan ini belum menerima sesi tatap muka.");
    expect(validateDraft({ ...remote, channel: "chat" }, [], NOW)).toBeNull();
  });

  it("filter Bisa tatap muka", () => {
    const list = filterConsultants(CONSULTANTS, { query: "", category: "all", onlineOnly: false, inPersonOnly: true, sort: "rating" });
    expect(list.length).toBe(8);
    expect(list.every((item) => item.inPerson)).toBe(true);
    expect(filterConsultants(CONSULTANTS, { query: "", category: "all", onlineOnly: false, sort: "rating" })).toHaveLength(10);
  });
});

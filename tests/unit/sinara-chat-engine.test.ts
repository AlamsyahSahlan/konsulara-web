import { describe, expect, it } from "vitest";

import { displayText, greeting, initialChatState, respond, SAFETY_MESSAGE } from "@/features/sinara/chat-engine";

describe("Agen Chat (MOCK)", () => {
  it("menyapa dengan pilihan keluhan dan menyatakan bukan konsultan manusia", () => {
    const hello = greeting();
    expect(hello.text).toContain("bukan pengganti konsultan manusia");
    expect(hello.quickReplies?.length).toBe(6);
  });

  it("mendiagnosa cerita pertama, menangkap fakta, lalu menanyakan tahap usaha", () => {
    const result = respond(initialChatState(), "Omzet turun dan pelanggan sepi sejak 3 bulan");
    expect(result.state.facts).toMatchObject({ trend: "turun", duration: "bulan" });
    expect(result.replies).toHaveLength(2);
    expect(result.replies[0].diagnosis?.primary?.category.id).toBe("pemasaran");
    expect(result.replies[1].text).toContain("tahap mana");
    expect(result.replies[1].quickReplies?.some((reply) => reply.value === "fact:stage=berjalan")).toBe(true);
    expect(result.state.pending).toBe("stage");
  });

  it("jawaban pilihan cepat melengkapi fakta dan menutup pertanyaan", () => {
    const first = respond(initialChatState(), "Omzet turun dan pelanggan sepi sejak 3 bulan");
    const second = respond(first.state, "fact:stage=berjalan");
    expect(second.state.facts.stage).toBe("berjalan");
    expect(second.replies.at(-1)?.quickReplies).toBeUndefined();
    expect(second.replies.at(-1)?.text).toContain("Informasi sudah cukup");
    expect(second.state.userTexts).toHaveLength(1);
  });

  it("tidak mengulang pertanyaan yang sudah ditanyakan walau tidak dijawab", () => {
    let state = initialChatState();
    const asked: string[] = [];
    for (const message of ["Stok sering menumpuk di gudang", "ada juga barang cacat", "dan pemasok terlambat"]) {
      const result = respond(state, message);
      state = result.state;
      asked.push(...result.replies.filter((reply) => reply.quickReplies).map((reply) => reply.text));
    }
    expect(new Set(asked).size).toBe(asked.length);
    expect(asked.length).toBeLessThanOrEqual(3);
  });

  it("tahap ide tidak menanyakan tren atau lama masalah", () => {
    const result = respond(initialChatState(), "Saya belum punya usaha, mau mulai usaha tapi bingung ide bisnis");
    expect(result.state.facts.stage).toBe("ide");
    expect(result.replies).toHaveLength(2);
    expect(result.replies[1].quickReplies).toBeUndefined();
  });

  it("pesan yang tidak dikenali meminta penjelasan dan menawarkan keluhan", () => {
    const result = respond(initialChatState(), "halo apa kabar");
    expect(result.replies).toHaveLength(1);
    expect(result.replies[0].diagnosis).toBeUndefined();
    expect(result.replies[0].quickReplies?.length).toBeGreaterThan(0);
  });

  it("serah-terima ke konsultan hanya bila diminta, bukan karena kata 'cukup' biasa", () => {
    const normal = respond(initialChatState(), "uang tidak cukup untuk bayar gaji");
    expect(normal.replies[0].diagnosis?.primary).not.toBeNull();
    expect(normal.replies.at(-1)?.text).not.toContain("Baik. Berikut konsultan");

    const withStory = respond(initialChatState(), "stok menumpuk dan produksi lambat");
    const handoff = respond(withStory.state, "act:cukup");
    expect(handoff.replies.at(-1)?.text).toContain("Berikut konsultan yang paling cocok");
    expect(handoff.replies[0].diagnosis?.consultants.length).toBeGreaterThan(0);

    const early = respond(initialChatState(), "act:cukup");
    expect(early.replies[0].text).toContain("Apa masalah utama bisnismu");
  });

  it("keluhan cepat dihitung tanpa mengubah teks dan tidak ganda", () => {
    let result = respond(initialChatState(), "complaint:stok");
    result = respond(result.state, "complaint:stok");
    expect(result.state.complaintIds).toEqual(["stok"]);
    expect(result.state.userTexts).toEqual([]);
    expect(result.replies[0].diagnosis?.primary?.category.id).toBe("operasional");
  });

  it("nilai fakta tidak valid diabaikan dan tidak menjadi teks percakapan", () => {
    const result = respond(initialChatState(), "fact:stage=aneh");
    expect(result.state.facts.stage).toBeUndefined();
    expect(result.state.userTexts).toEqual([]);
    expect(result.replies[0].diagnosis).toBeUndefined();
  });

  it("pesan krisis dijawab dengan dukungan, tanpa diagnosa bisnis", () => {
    const state = initialChatState();
    const result = respond(state, "usaha saya bangkrut, saya mau bunuh diri");
    expect(result.replies).toEqual([{ text: SAFETY_MESSAGE }]);
    expect(result.state).toBe(state);
  });

  it("pesan kosong diabaikan dan input panjang dipotong", () => {
    const state = initialChatState();
    expect(respond(state, "   ")).toEqual({ state, replies: [] });
    const long = respond(state, `omzet ${"x".repeat(2000)}`);
    expect(long.state.userTexts[0].length).toBe(1000);
  });

  it("tidak memodifikasi state sebelumnya", () => {
    const state = initialChatState();
    respond(state, "Omzet turun sejak 3 bulan");
    expect(state).toEqual(initialChatState());
  });

  it("displayText memetakan nilai tombol ke label yang dibaca pengguna", () => {
    expect(displayText("complaint:stok")).toBe("Stok sering kosong atau menumpuk");
    expect(displayText("fact:trend=turun")).toBe("Menurun");
    expect(displayText("act:cukup")).toContain("hubungkan");
    expect(displayText("tulisan bebas")).toBe("tulisan bebas");
  });
});

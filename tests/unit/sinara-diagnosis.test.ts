import { describe, expect, it } from "vitest";

import { assessUrgency, diagnose, normalize, recommendConsultants, scoreCategories } from "@/features/sinara/diagnosis";

describe("scoreCategories", () => {
  it("kata pendek harus cocok utuh dan kata panjang cocok awalan", () => {
    expect(scoreCategories("saya butuh kasir baru").some((item) => item.category.id === "keuangan")).toBe(false);
    expect(scoreCategories("uang kas habis").some((item) => item.category.id === "keuangan")).toBe(true);
    expect(scoreCategories("karyawannya sering keluar")[0].category.id).toBe("sdm");
    expect(scoreCategories("timbangan rusak").some((item) => item.category.id === "sdm")).toBe(false);
  });

  it("frasa lebih dari satu kata bernilai lebih tinggi", () => {
    const [top] = scoreCategories("harga jual terlalu rendah");
    expect(top.category.id).toBe("keuangan");
    expect(top.score).toBe(2);
  });

  it("menambahkan bobot keluhan cepat dan mengabaikan id tak dikenal", () => {
    const [top] = scoreCategories("", ["stok", "stok", "tidak-ada"]);
    expect(top.category.id).toBe("operasional");
    expect(top.score).toBe(3);
    expect(scoreCategories("", ["tidak-ada"])).toHaveLength(0);
  });

  it("normalisasi menghapus tanda baca dan huruf besar", () => {
    expect(normalize("  Omzet, TURUN!!  ")).toBe(" omzet turun ");
  });
});

describe("diagnose", () => {
  it("mengarahkan cerita omzet turun ke pemasaran dengan konsultan yang sesuai", () => {
    const result = diagnose({ text: "Omzet warung turun dan pelanggan sepi, promosi tidak jalan" });
    expect(result.primary?.category.id).toBe("pemasaran");
    expect(result.confidence).toBe("tinggi");
    expect(result.causes.length).toBeGreaterThan(0);
    expect(result.nextSteps.length).toBeGreaterThan(0);
    expect(result.consultants.length).toBeGreaterThan(0);
    expect(result.consultants.length).toBeLessThanOrEqual(3);
    expect(result.consultants.every((item) => item.categories.includes("pemasaran"))).toBe(true);
    expect(result.summary).toContain("Pemasaran & Penjualan");
  });

  it("mengenali perizinan dan menyebut bidang lain yang terkait", () => {
    const result = diagnose({ text: "Mau urus NIB, izin, PIRT, dan pajak, juga bingung biaya dan utang" });
    expect(result.primary?.category.id).toBe("legalitas");
    expect(result.others.map((item) => item.category.id)).toContain("keuangan");
    expect(result.summary).toContain("Bidang lain");
  });

  it("tanpa petunjuk tidak mengarang diagnosa", () => {
    const result = diagnose({ text: "halo apa kabar" });
    expect(result.primary).toBeNull();
    expect(result.confidence).toBe("rendah");
    expect(result.consultants).toEqual([]);
    expect(result.causes).toEqual([]);
    expect(result.summary).toContain("Belum cukup informasi");
  });

  it("keluhan yang dipilih saja sudah cukup menentukan bidang", () => {
    const result = diagnose({ text: "", complaintIds: ["karyawan-keluar", "kinerja-tim"] });
    expect(result.primary?.category.id).toBe("sdm");
    expect(result.confidence).toBe("tinggi");
  });

  it("tahap ide menambahkan saran uji pasar", () => {
    const result = diagnose({ text: "mau mulai usaha tapi belum ada ide", facts: { stage: "ide" } });
    expect(result.summary).toContain("uji dulu ke calon pembeli");
  });
});

describe("assessUrgency", () => {
  it("rendah tanpa tanda bahaya", () => {
    expect(assessUrgency("ingin menambah menu").level).toBe("rendah");
  });

  it("menilai tinggi bila ada frasa mendesak dan penurunan berlarut", () => {
    const result = assessUrgency("utang menumpuk dan terancam bangkrut", { trend: "turun", duration: "bulan" });
    expect(result.level).toBe("tinggi");
    expect(result.reasons.length).toBe(3);
  });

  it("sedang bila hanya tren menurun sesaat", () => {
    expect(assessUrgency("penjualan lesu", { trend: "turun", duration: "minggu" }).level).toBe("sedang");
  });
});

describe("recommendConsultants", () => {
  it("kosong tanpa bidang utama dan menghormati batas", () => {
    expect(recommendConsultants(null)).toEqual([]);
    expect(recommendConsultants("keuangan", [], 1)).toHaveLength(1);
  });

  it("mengutamakan kecocokan bidang utama sebelum bidang lain", () => {
    const result = recommendConsultants("legalitas", ["keuangan"], 10);
    const firstNonLegal = result.findIndex((item) => !item.categories.includes("legalitas"));
    const lastLegal = result.map((item) => item.categories.includes("legalitas")).lastIndexOf(true);
    expect(firstNonLegal === -1 || firstNonLegal > lastLegal).toBe(true);
  });
});

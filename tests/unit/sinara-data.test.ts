import { describe, expect, it } from "vitest";

import { ARTICLES, findArticle } from "@/features/sinara/articles";
import { CATEGORIES, QUICK_COMPLAINTS, findCategory } from "@/features/sinara/categories";
import { CONSULTANTS, consultantsByCategory, findConsultant, formatRupiah, initials } from "@/features/sinara/consultants";
import { filterConsultants } from "@/features/sinara/consultant-filter";
import { generatePromo } from "@/features/sinara/promo";

describe("data Konsulara", () => {
  it("setiap bidang memiliki kata kunci, penyebab, langkah awal, dan konsultan", () => {
    expect(new Set(CATEGORIES.map((item) => item.id)).size).toBe(CATEGORIES.length);
    for (const category of CATEGORIES) {
      expect(category.keywords.length).toBeGreaterThan(5);
      expect(category.causes.length).toBeGreaterThanOrEqual(3);
      expect(category.nextSteps.length).toBeGreaterThanOrEqual(3);
      expect(consultantsByCategory(category.id).length).toBeGreaterThanOrEqual(1);
      for (const keyword of category.keywords) expect(keyword).toBe(keyword.toLowerCase());
    }
  });

  it("keluhan cepat hanya merujuk bidang yang ada", () => {
    expect(new Set(QUICK_COMPLAINTS.map((item) => item.id)).size).toBe(QUICK_COMPLAINTS.length);
    for (const complaint of QUICK_COMPLAINTS) {
      for (const id of Object.keys(complaint.weights)) expect(findCategory(id)).toBeDefined();
    }
  });

  it("profil konsultan valid dan unik", () => {
    expect(new Set(CONSULTANTS.map((item) => item.id)).size).toBe(CONSULTANTS.length);
    for (const consultant of CONSULTANTS) {
      expect(consultant.categories.every((id) => findCategory(id))).toBe(true);
      expect(consultant.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)).toBe(true);
      expect(consultant.slots.every((slot) => /^([01]\d|2[0-3]):[0-5]\d$/.test(slot))).toBe(true);
      expect(consultant.rating).toBeGreaterThanOrEqual(1);
      expect(consultant.rating).toBeLessThanOrEqual(5);
      expect(consultant.priceIdr).toBeGreaterThan(0);
    }
    expect(findConsultant("rina-kusuma")?.name).toContain("Rina");
    expect(findConsultant("tidak-ada")).toBeUndefined();
  });

  it("artikel unik, mengacu bidang yang ada, dan memiliki isi", () => {
    expect(new Set(ARTICLES.map((item) => item.slug)).size).toBe(ARTICLES.length);
    for (const article of ARTICLES) {
      expect(findCategory(article.category)).toBeDefined();
      expect(article.sections.length).toBeGreaterThan(0);
      expect(article.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(findArticle(ARTICLES[0].slug)).toBe(ARTICLES[0]);
    expect(findArticle("tidak-ada")).toBeUndefined();
  });

  it("format rupiah dan inisial", () => {
    expect(formatRupiah(150000)).toBe("Rp150.000");
    expect(initials("Rina Kusuma, M.M.")).toBe("RK");
    expect(initials("Yoga")).toBe("Y");
  });
});

describe("filterConsultants", () => {
  const base = { query: "", category: "all", onlineOnly: false, sort: "rating" } as const;

  it("memfilter bidang, status online, dan kata kunci", () => {
    expect(filterConsultants(CONSULTANTS, base)).toHaveLength(CONSULTANTS.length);
    const legal = filterConsultants(CONSULTANTS, { ...base, category: "legalitas" });
    expect(legal.length).toBeGreaterThan(0);
    expect(legal.every((item) => item.categories.includes("legalitas"))).toBe(true);
    expect(filterConsultants(CONSULTANTS, { ...base, onlineOnly: true }).every((item) => item.online)).toBe(true);
    expect(filterConsultants(CONSULTANTS, { ...base, query: "makassar pemasaran" }).map((item) => item.id)).toContain("andi-fadli");
    expect(filterConsultants(CONSULTANTS, { ...base, query: "zzzz" })).toHaveLength(0);
  });

  it("memfilter menurut kota dan batas tarif", () => {
    const makassar = filterConsultants(CONSULTANTS, { ...base, city: "Makassar" });
    expect(makassar.length).toBeGreaterThan(0);
    expect(makassar.every((item) => item.city === "Makassar")).toBe(true);
    const cheap = filterConsultants(CONSULTANTS, { ...base, maxPriceIdr: 150000 });
    expect(cheap.length).toBeGreaterThan(0);
    expect(cheap.length).toBeLessThan(CONSULTANTS.length);
    expect(cheap.every((item) => item.priceIdr <= 150000)).toBe(true);
  });

  it("mengurutkan menurut rating, tarif, dan pengalaman", () => {
    const rating = filterConsultants(CONSULTANTS, base);
    expect(rating[0].rating).toBeGreaterThanOrEqual(rating[rating.length - 1].rating);
    const cheap = filterConsultants(CONSULTANTS, { ...base, sort: "harga-termurah" });
    expect(cheap[0].priceIdr).toBe(Math.min(...CONSULTANTS.map((item) => item.priceIdr)));
    const senior = filterConsultants(CONSULTANTS, { ...base, sort: "pengalaman" });
    expect(senior[0].experienceYears).toBe(Math.max(...CONSULTANTS.map((item) => item.experienceYears)));
  });
});

describe("generatePromo", () => {
  it("menyusun materi dari profil tanpa janji hasil dan menerapkan penawaran", () => {
    const consultant = findConsultant("rina-kusuma");
    if (!consultant) throw new Error("fixture");
    const promo = generatePromo(consultant, { offer: "Sesi pertama diskon 20%" });
    expect(promo.headline).toContain("Rina Kusuma");
    expect(promo.instagramCaption).toContain("Sesi pertama diskon 20%");
    expect(promo.instagramCaption).toContain("Rp150.000");
    expect(promo.instagramCaption).toContain("bergantung pada kondisi");
    expect(promo.whatsappBroadcast).toContain("Rina Kusuma");
    expect(promo.hashtags).toContain("#KeuanganModal");
    expect(promo.hashtags.length).toBeLessThanOrEqual(6);
    expect(promo.posterLines).toHaveLength(4);
    expect(generatePromo(consultant).posterLines[2]).toBe("Mulai Rp150.000 / sesi");
    expect(JSON.stringify(generatePromo(consultant))).not.toMatch(/garansi|dijamin|pasti untung/i);
  });
});

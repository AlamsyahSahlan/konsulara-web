import type { CategoryId } from "@/features/sinara/categories";
import { findCategory } from "@/features/sinara/categories";
import type { Consultant } from "@/features/sinara/consultants";

export type ConsultantSort = "rating" | "harga-termurah" | "pengalaman";

export type ConsultantFilter = {
  query: string;
  category: CategoryId | "all";
  onlineOnly: boolean;
  inPersonOnly?: boolean;
  city?: string;
  maxPriceIdr?: number;
  sort: ConsultantSort;
};

export const SORT_LABEL: Record<ConsultantSort, string> = {
  rating: "Rating tertinggi",
  "harga-termurah": "Tarif termurah",
  pengalaman: "Pengalaman terlama",
};

export function filterConsultants(list: readonly Consultant[], filter: ConsultantFilter): Consultant[] {
  const query = filter.query.trim().toLowerCase();
  const result = list.filter((consultant) => {
    if (filter.category !== "all" && !consultant.categories.includes(filter.category)) return false;
    if (filter.onlineOnly && !consultant.online) return false;
    if (filter.inPersonOnly && !consultant.inPerson) return false;
    if (filter.city && consultant.city !== filter.city) return false;
    if (filter.maxPriceIdr !== undefined && consultant.priceIdr > filter.maxPriceIdr) return false;
    if (!query) return true;
    const haystack = [
      consultant.name, consultant.title, consultant.city, consultant.bio, ...consultant.expertise,
      ...consultant.categories.map((id) => findCategory(id)?.name ?? ""),
    ].join(" ").toLowerCase();
    return query.split(/\s+/).every((word) => haystack.includes(word));
  });
  const sorters: Record<ConsultantSort, (a: Consultant, b: Consultant) => number> = {
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
    "harga-termurah": (a, b) => a.priceIdr - b.priceIdr,
    pengalaman: (a, b) => b.experienceYears - a.experienceYears,
  };
  return result.sort(sorters[filter.sort]);
}

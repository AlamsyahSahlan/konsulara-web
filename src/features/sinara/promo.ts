import { findCategory } from "@/features/sinara/categories";
import { formatRupiah, type Consultant } from "@/features/sinara/consultants";

export type PromoKit = {
  headline: string;
  instagramCaption: string;
  whatsappBroadcast: string;
  hashtags: readonly string[];
  posterLines: readonly string[];
};

export type PromoOptions = { offer?: string };

function hashtagFrom(text: string): string {
  const compact = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, " ").trim();
  return `#${compact.split(" ").filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase()).join("")}`;
}

// Agen Promosi (MOCK): menyusun materi dari templat dan data profil, tanpa model AI dan tanpa janji hasil.
export function generatePromo(consultant: Consultant, options: PromoOptions = {}): PromoKit {
  const area = consultant.categories.map((id) => findCategory(id)?.name ?? id);
  const mainArea = area[0] ?? "bisnis";
  const offer = options.offer?.trim().slice(0, 80) || "";
  const expertise = consultant.expertise.slice(0, 3).join(", ");
  const price = formatRupiah(consultant.priceIdr);
  const offerLine = offer ? `${offer}\n` : "";

  const headline = `Bingung soal ${mainArea.toLowerCase()}? Konsultasi bersama ${consultant.name}`;
  const instagramCaption = [
    `${headline}.`,
    "",
    `${consultant.title} dengan pengalaman ${consultant.experienceYears} tahun. Topik yang dibahas: ${expertise}.`,
    `${offerLine}Sesi mulai ${price} per sesi. Jadwalkan lewat Konsulara (link di bio).`,
    "",
    "Hasil konsultasi bergantung pada kondisi dan tindak lanjut masing-masing usaha.",
  ].join("\n").replace(/\n{3,}/g, "\n\n");

  const whatsappBroadcast = [
    `Halo, Kak! Saya ${consultant.name}, ${consultant.title}.`,
    `Sedang ada kendala di ${mainArea.toLowerCase()} pada usahamu? Saya bisa membantu membahas ${expertise}.`,
    offer ? `${offer}.` : "",
    `Konsultasi ${price}/sesi, bisa lewat chat, video, atau telepon. Balas pesan ini untuk jadwal terdekat.`,
  ].filter(Boolean).join("\n");

  return {
    headline,
    instagramCaption,
    whatsappBroadcast,
    hashtags: ["#Konsulara", "#KonsultanBisnis", "#UMKM", ...consultant.categories.map((id) => hashtagFrom(findCategory(id)?.name ?? id))].slice(0, 6),
    posterLines: [headline, `${consultant.title} · ${consultant.experienceYears} tahun pengalaman`, offer || `Mulai ${price} / sesi`, "Pesan jadwal di Konsulara"],
  };
}

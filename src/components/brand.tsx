import Image from "next/image";
import { cn } from "@/lib/cn";

export const BRAND_NAME = "Konsulara";
export const BRAND_TAGLINE = "Konsultasi bisnis online untuk pemilik usaha.";
export const BRAND_DESCRIPTION = "Konsulara membantu pemilik usaha mengenali masalah bisnisnya lewat Cek Masalah dan Chat, lalu mengarahkannya ke konsultan yang sesuai. Pembayaran masih simulasi dan profil bertanda Profil contoh adalah data fiktif.";

// Logo: monogram K yang lengan atasnya menjadi panah naik, dengan kata-merek serif.
export function Brand({ compact = false, tone = "dark" }: { compact?: boolean; tone?: "dark" | "light" }) {
  const size = compact ? 28 : 42;
  return (
    <span className={cn("inline-flex items-center align-middle", compact ? "gap-2" : "gap-3")}>
      <Image src="/brand-mark.svg" alt="" width={size} height={size} unoptimized />
      <span className="flex flex-col leading-none">
        <span className={cn("font-serif font-bold tracking-tight", compact ? "text-lg" : "text-2xl", tone === "light" ? "text-white" : "text-brand")}>Konsulara</span>
        {compact ? null : (
          <span aria-hidden className={cn("mt-1.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.24em]", tone === "light" ? "text-[#e9c36e]" : "text-accent-strong")}>Konsultasi Bisnis</span>
        )}
      </span>
    </span>
  );
}

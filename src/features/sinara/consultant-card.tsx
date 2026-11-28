import Link from "next/link";
import { Briefcase, MapPin, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { findCategory, type CategoryId } from "@/features/sinara/categories";
import { formatRupiah, SESSION_DURATION_MINUTES, type Consultant } from "@/features/sinara/consultants";
import { PortraitIllustration } from "@/features/sinara/portrait";

// Foto potret stok (Pexels) untuk profil contoh. Orang pada foto bukan konsultan sungguhan.
const DEMO_PHOTO_IDS: ReadonlySet<string> = new Set([
  "rina-kusuma", "andi-fadli", "dewi-lestari", "budi-santoso", "siti-nurhaliza", "yoga-pratama", "maya-anggraini", "hendra-wijaya", "nurul-aini", "fajar-ramadhan",
]);

export function consultantPhoto(id: string | undefined, photoUrl?: string | null): string | null {
  if (photoUrl) return photoUrl;
  return id && DEMO_PHOTO_IDS.has(id) ? `/photos/${id}.webp` : null;
}

export function ConsultantAvatar({ name, id, size = "md", photoUrl }: { name: string; id?: string; size?: "sm" | "md" | "lg"; photoUrl?: string | null }) {
  const src = consultantPhoto(id, photoUrl);
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 overflow-hidden rounded-full ring-2 ring-white shadow-sm ${size === "lg" ? "size-24" : size === "sm" ? "size-8" : "size-14"}`}
    >
      {src ? (
        // Foto disajikan dari folder public atau API sendiri, jadi tidak perlu pengoptimal gambar.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover object-top" loading="lazy" />
      ) : (
        <PortraitIllustration seed={id ?? name} className="size-full" />
      )}
    </span>
  );
}

export function profileHref(consultant: Consultant, category?: CategoryId | null): string {
  return `/konsultan/${consultant.id}${category ? `?bidang=${category}` : ""}`;
}

export function ConsultantMiniCard({ consultant, category }: { consultant: Consultant; category?: CategoryId | null }) {
  const href = profileHref(consultant, category);
  const src = consultantPhoto(consultant.id, consultant.photoUrl);
  return (
    <Card as="article" className="flex h-full w-full flex-col overflow-hidden p-0 transition-shadow hover:shadow-md">
      <Link href={href} aria-hidden tabIndex={-1} className="relative block aspect-square overflow-hidden bg-brand-soft">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" className="size-full object-cover object-top" />
        ) : (
          <PortraitIllustration seed={consultant.id} className="size-full" />
        )}
        <span className="absolute left-1.5 top-1.5">
          {consultant.real ? <Badge tone="success" className="bg-white text-[10px]">Terverifikasi</Badge> : <Badge tone="warning" className="bg-white text-[10px]">Contoh</Badge>}
        </span>
        {consultant.online ? <span className="absolute bottom-1.5 left-1.5"><Badge tone="success" className="bg-white text-[10px]">Online</Badge></span> : null}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-2.5 text-xs">
        <h4 className="line-clamp-1 text-sm font-semibold">
          <Link href={href} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{consultant.name}</Link>
        </h4>
        <p className="line-clamp-2 text-muted">{consultant.title}</p>
        <p className="inline-flex items-center gap-1 text-muted">
          <Star aria-hidden className="size-3.5 text-accent" />
          {consultant.real && consultant.reviews === 0 ? "Baru" : consultant.rating.toFixed(1)}
          <span aria-hidden>·</span> {consultant.experienceYears} th <span aria-hidden>·</span> <span className="truncate">{consultant.city}</span>
        </p>
        <p className="font-semibold">{formatRupiah(consultant.priceIdr)} <span className="font-normal text-muted">/ sesi ({SESSION_DURATION_MINUTES} menit)</span></p>
        <Link href={`${href}#janji`} className={buttonVariants({ size: "sm", className: "mt-auto w-full" })}>Buat Janji</Link>
      </div>
    </Card>
  );
}

export function ConsultantCard({ consultant, category }: { consultant: Consultant; category?: CategoryId | null }) {
  const href = profileHref(consultant, category);
  const src = consultantPhoto(consultant.id, consultant.photoUrl);
  return (
    <Card as="article" className="group flex h-full w-full flex-col overflow-hidden p-0 transition-shadow hover:shadow-lg">
      <Link href={href} aria-hidden tabIndex={-1} className="relative block aspect-[5/4] overflow-hidden bg-brand-soft">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" className="size-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <PortraitIllustration seed={consultant.id} className="size-full" />
        )}
        <span className="absolute left-3 top-3">
          {consultant.real ? <Badge tone="success" className="bg-white">Terverifikasi</Badge> : <Badge tone="warning" className="bg-white">Profil contoh</Badge>}
        </span>
        <span className="absolute bottom-3 left-3">
          <Badge tone={consultant.online ? "success" : "neutral"} className="bg-white">{consultant.online ? "Online" : "Terjadwal"}</Badge>
        </span>
        {consultant.inPerson ? <span className="absolute bottom-3 right-3"><Badge tone="info" className="bg-white">Tatap muka</Badge></span> : null}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="space-y-1">
          <h3 className="font-serif text-lg font-bold leading-snug">
            <Link href={href} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {consultant.name}
            </Link>
          </h3>
          <p className="text-sm text-muted">{consultant.title}</p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <li className="inline-flex items-center gap-1.5"><Star aria-hidden className="size-4 text-accent" /> {consultant.real && consultant.reviews === 0 ? "Belum ada ulasan" : `${consultant.rating.toFixed(1)} (${consultant.reviews} ulasan)`}</li>
          <li className="inline-flex items-center gap-1.5"><Briefcase aria-hidden className="size-4" /> {consultant.experienceYears} tahun</li>
          <li className="inline-flex items-center gap-1.5"><MapPin aria-hidden className="size-4" /> {consultant.city}</li>
        </ul>
        <ul className="flex flex-wrap gap-1.5">
          {consultant.categories.map((id) => (
            <li key={id}><Badge tone="info">{findCategory(id)?.name ?? id}</Badge></li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm"><span className="text-base font-bold">{formatRupiah(consultant.priceIdr)}</span> <span className="text-muted">/ sesi ({SESSION_DURATION_MINUTES} menit)</span></p>
          <Link href={`${href}#janji`} className={buttonVariants({ size: "sm" })}>
            Buat Janji
          </Link>
        </div>
      </div>
    </Card>
  );
}

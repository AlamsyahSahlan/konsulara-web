import Link from "next/link";
import { BadgeCheck, Briefcase, CalendarDays, MapPin, Star, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { findCategory, type CategoryId } from "@/features/sinara/categories";
import { consultantPhoto, profileHref } from "@/features/sinara/consultant-card";
import { formatRupiah, SESSION_DURATION_MINUTES, type Consultant } from "@/features/sinara/consultants";
import { PortraitIllustration } from "@/features/sinara/portrait";

const DAY_NAME = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

export function describeDays(days: readonly number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 0) return "Jadwal belum diatur";
  const contiguous = sorted.every((day, index) => index === 0 || day === sorted[index - 1] + 1);
  if (sorted.length > 2 && contiguous) return `${DAY_NAME[sorted[0]]}–${DAY_NAME[sorted[sorted.length - 1]]}`;
  return sorted.map((day) => DAY_NAME[day]).join(", ");
}

function describeSlots(slots: readonly string[]): string {
  if (slots.length === 0) return "";
  const first = slots[0].replace(":", ".");
  const last = slots[slots.length - 1].replace(":", ".");
  return first === last ? first : `${first}–${last}`;
}

function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span aria-hidden className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={n <= full ? "size-4 fill-accent text-accent" : "size-4 text-border-strong"} />
      ))}
    </span>
  );
}

export function ConsultantRow({ consultant, category }: { consultant: Consultant; category?: CategoryId | null }) {
  const href = profileHref(consultant, category);
  const src = consultantPhoto(consultant.id, consultant.photoUrl);
  const noReviews = consultant.real && consultant.reviews === 0;
  return (
    <article className="group relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(15,27,45,0.04)] transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_12px_32px_-12px_rgba(18,50,90,0.35)] sm:flex-row sm:p-5">
      <Link href={href} aria-hidden tabIndex={-1} className="relative block h-56 shrink-0 overflow-hidden rounded-xl bg-brand-soft sm:h-auto sm:w-44 lg:w-52">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" className="size-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <PortraitIllustration seed={consultant.id} className="size-full" />
        )}
        <span className="absolute left-2.5 top-2.5">
          {consultant.real ? <Badge tone="success" className="bg-white">Terverifikasi</Badge> : <Badge tone="warning" className="bg-white">Profil contoh</Badge>}
        </span>
        {consultant.online ? (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-success shadow-sm">
            <span aria-hidden className="size-2 rounded-full bg-[#2fc15d]" /> Online
          </span>
        ) : null}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="space-y-1">
            <h3 className="font-serif text-xl font-bold leading-snug">
              <Link href={href} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{consultant.name}</Link>
            </h3>
            <p className="flex items-center gap-1.5 text-sm font-medium text-brand">
              <BadgeCheck aria-hidden className="size-4 text-accent" /> {consultant.title}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {noReviews ? (
              <span className="text-muted">Belum ada ulasan</span>
            ) : (
              <>
                <Stars rating={consultant.rating} />
                <span className="font-bold">{consultant.rating.toFixed(1)}</span>
                <span className="text-muted">({consultant.reviews} ulasan)</span>
              </>
            )}
          </div>

          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
            <li className="inline-flex items-center gap-1.5"><Briefcase aria-hidden className="size-4" /> {consultant.experienceYears} tahun pengalaman</li>
            <li className="inline-flex items-center gap-1.5"><MapPin aria-hidden className="size-4" /> {consultant.city}</li>
            {consultant.inPerson ? <li className="inline-flex items-center gap-1.5"><Users aria-hidden className="size-4" /> Bisa tatap muka</li> : null}
          </ul>

          <ul className="flex flex-wrap gap-1.5">
            {consultant.categories.map((id) => (
              <li key={id}><Badge tone="info">{findCategory(id)?.name ?? id}</Badge></li>
            ))}
            {consultant.expertise.slice(0, 2).map((item) => (
              <li key={item}><Badge tone="neutral">{item}</Badge></li>
            ))}
          </ul>

          <p className="mt-auto inline-flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-sm font-medium text-accent-strong">
            <CalendarDays aria-hidden className="size-4 shrink-0" />
            <span>Jadwal: {describeDays(consultant.days)}{consultant.slots.length ? `, ${describeSlots(consultant.slots)}` : ""}</span>
          </p>
        </div>

        <div className="flex shrink-0 flex-row items-end justify-between gap-3 border-t border-border pt-4 lg:w-44 lg:flex-col lg:items-stretch lg:justify-between lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="lg:text-right">
            <p className="text-xs uppercase tracking-wide text-muted">Tarif per sesi ({SESSION_DURATION_MINUTES} menit)</p>
            <p className="font-serif text-2xl font-bold text-brand">{formatRupiah(consultant.priceIdr)}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Link href={`${href}#janji`} className={buttonVariants({ variant: "primary", className: "!bg-accent !text-accent-foreground hover:!bg-accent-hover" })}>Buat Janji</Link>
            <Link href={href} className={buttonVariants({ variant: "secondary", size: "sm" })} aria-label={`Lihat profil ${consultant.name}`}>Lihat Profil</Link>
          </div>
        </div>
      </div>
    </article>
  );
}

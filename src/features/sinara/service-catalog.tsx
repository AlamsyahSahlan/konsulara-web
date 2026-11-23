"use client";

import Link from "next/link";
import { useState } from "react";
import { Clock, PackageCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORIES, findCategory, type CategoryId } from "@/features/sinara/categories";
import { ConsultantAvatar } from "@/features/sinara/consultant-card";
import { formatRupiah } from "@/features/sinara/consultants";
import { type ServiceItem } from "@/features/sinara/services";
import { useApi } from "@/features/platform/use-api";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";

export function ServiceCard({ service }: { service: ServiceItem }) {
  const consultant = service.consultant;
  return (
    <Card as="article" className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <Badge tone="info">{findCategory(service.category)?.name}</Badge>
        {consultant && !consultant.real ? <Badge tone="warning">Contoh</Badge> : null}
      </div>
      <h3 className="font-serif text-lg font-semibold leading-snug">
        <Link href={`/jasa/${service.id}`} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{service.title}</Link>
      </h3>
      <p className="text-sm leading-relaxed text-muted">{service.summary}</p>
      {consultant ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <ConsultantAvatar name={consultant.name} id={consultant.id} photoUrl={consultant.photoUrl} size="sm" />
          <span className="truncate">oleh {consultant.name}</span>
        </p>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div>
          <p className="text-sm font-semibold">{formatRupiah(service.priceIdr)}</p>
          <p className="inline-flex items-center gap-1 text-xs text-muted"><Clock aria-hidden className="size-3.5" /> Pengerjaan {service.leadTimeDays} hari kerja</p>
        </div>
        <Link href={`/jasa/${service.id}`} className={buttonVariants({ size: "sm" })}>Lihat jasa</Link>
      </div>
    </Card>
  );
}

export function ServiceCatalog() {
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const { data, error } = useApi<{ services: ServiceItem[] }>("/api/services");
  if (error) return <Alert tone="error" title={error} />;
  if (!data) return <p role="status">Memuat jasa...</p>;
  const list = data.services.filter((service) => category === "all" || service.category === category);
  return (
    <div className="space-y-6">
      <ul aria-label="Filter bidang" className="flex flex-wrap gap-2">
        {[{ id: "all" as const, name: "Semua jasa" }, ...CATEGORIES].map((item) => {
          const active = category === item.id;
          return (
            <li key={item.id}>
              <button type="button" aria-pressed={active} onClick={() => setCategory(item.id)}
                className={cn("min-h-9 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", active ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-surface hover:bg-surface-muted")}>
                {item.name}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="text-sm text-muted">{list.length} jasa tersedia.</p>
      {list.length === 0 ? (
        <EmptyState title="Belum ada jasa di bidang ini" description="Pilih bidang lain atau lihat semua jasa." action={<button type="button" className={buttonVariants({ variant: "secondary" })} onClick={() => setCategory("all")}><PackageCheck aria-hidden className="size-4" /> Semua jasa</button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((service) => <li key={service.id} className="flex"><ServiceCard service={service} /></li>)}
        </ul>
      )}
    </div>
  );
}

export function FeaturedServices() {
  const { data, error } = useApi<{ services: ServiceItem[] }>("/api/services");
  if (error) return <Alert tone="error" title={error} />;
  if (!data) return <p role="status" className="text-sm text-muted">Memuat jasa...</p>;
  if (data.services.length === 0) return <p className="text-sm text-muted">Belum ada jasa yang tersedia.</p>;
  return <ul className="space-y-3">{data.services.slice(0, 2).map((service) => <li key={service.id}><ServiceCard service={service} /></li>)}</ul>;
}

export function PublicServiceCount() {
  const { data, error } = useApi<{ services: ServiceItem[] }>("/api/services");
  return error ? <span className="text-xs">Gagal memuat jumlah</span> : data ? data.services.length : <span aria-label="Memuat jumlah jasa">...</span>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Check, Clock } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { findCategory } from "@/features/sinara/categories";
import { ConsultantAvatar } from "@/features/sinara/consultant-card";
import { formatRupiah } from "@/features/sinara/consultants";
import { OrderPanel } from "@/features/sinara/order-panel";
import { SERVICES } from "@/features/sinara/services";
import { ensurePlatformReady, flushPlatformWrites } from "@/server/platform/db";
import { getService } from "@/server/platform/services";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return SERVICES.map((service) => ({ id: service.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  await connection();
  await ensurePlatformReady();
  const service = getService(id);
  await flushPlatformWrites();
  return service ? { title: service.title, description: service.summary } : { title: "Jasa tidak ditemukan" };
}

async function ServiceContent({ params }: { params: Params }) {
  const { id } = await params;
  await connection();
  await ensurePlatformReady();
  const service = getService(id);
  await flushPlatformWrites();
  if (!service) notFound();
  const consultant = service.consultant;

  return (
    <div className="space-y-8">
      <nav aria-label="Jejak halaman" className="text-sm text-muted">
        <Link href="/jasa" className="underline-offset-4 hover:underline">Jasa</Link> / <span aria-current="page">{service.title}</span>
      </nav>
      {consultant && !consultant.real ? <Alert tone="warning" title="Jasa contoh untuk demo">Jasa, tarif, dan konsultan pada halaman ini adalah data fiktif untuk memperagakan alur pemesanan.</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <header className="space-y-3">
            <Badge tone="info">{findCategory(service.category)?.name}</Badge>
            <h1 className="font-serif text-3xl font-semibold tracking-tight">{service.title}</h1>
            <p className="text-lg leading-relaxed text-muted">{service.summary}</p>
            <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
              <span className="font-semibold">{formatRupiah(service.priceIdr)}</span>
              <span className="inline-flex items-center gap-1 text-muted"><Clock aria-hidden className="size-4" /> Pengerjaan {service.leadTimeDays} hari kerja</span>
            </p>
          </header>

          <Card as="section" aria-labelledby="hasil" className="space-y-3">
            <h2 id="hasil" className="font-semibold">Yang kamu terima</h2>
            <ul className="space-y-2 text-sm leading-relaxed">
              {service.deliverables.map((item) => <li key={item} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-strong" />{item}</li>)}
            </ul>
          </Card>

          <Card as="section" aria-labelledby="siapkan" className="space-y-3">
            <h2 id="siapkan" className="font-semibold">Yang perlu kamu siapkan</h2>
            <ul className="list-inside list-disc space-y-1.5 text-sm leading-relaxed">
              {service.needs.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </Card>

          {consultant ? (
            <Card as="section" aria-labelledby="oleh" className="flex items-center gap-4">
              <ConsultantAvatar name={consultant.name} id={consultant.id} photoUrl={consultant.photoUrl} />
              <div className="min-w-0">
                <h2 id="oleh" className="sr-only">Konsultan</h2>
                <p className="font-semibold"><Link href={`/konsultan/${consultant.id}`} className="underline-offset-4 hover:underline">{consultant.name}</Link></p>
                <p className="text-sm text-muted">{consultant.title} · {consultant.city}</p>
                <p className="text-xs text-muted">{consultant.real ? "Konsultan terverifikasi" : "Profil contoh"}</p>
              </div>
            </Card>
          ) : null}
          <p className="text-xs text-muted">Ruang lingkup dapat disesuaikan setelah konsultan menerima pesanan. Hasil kerja bukan jaminan hasil usaha.</p>
        </div>

        <OrderPanel service={service} />
      </div>
    </div>
  );
}

export default function JasaDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat jasa...</p>}>
      <ServiceContent params={params} />
    </Suspense>
  );
}

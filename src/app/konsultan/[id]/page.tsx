import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { type CategoryId } from "@/features/sinara/categories";
import { ConsultantProfileView } from "@/features/sinara/consultant-profile";
import { CONSULTANTS, findConsultant } from "@/features/sinara/consultants";
import { RemoteProfile } from "@/features/sinara/remote-profile";
import { resolveBookable } from "@/server/platform/consultants";
import { ensurePlatformReady } from "@/server/platform/db";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return CONSULTANTS.map((consultant) => ({ id: consultant.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  await connection();
  await ensurePlatformReady();
  const consultant = resolveBookable(id);
  return consultant ? { title: `${consultant.name} - ${consultant.title}` } : { title: "Profil konsultan", robots: { index: false } };
}

type Search = Promise<{ bidang?: string | string[] }>;

async function Profile({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  const { bidang } = await searchParams;
  const value = Array.isArray(bidang) ? bidang[0] : bidang;
  await connection();
  await ensurePlatformReady();
  const consultant = resolveBookable(id);
  // Selain profil contoh bawaan, id berasal dari konsultan sungguhan yang dimuat dari server.
  if (!findConsultant(id)) return <RemoteProfile id={id} bidang={value} />;
  if (!consultant) notFound();
  const categoryId = value && consultant.categories.includes(value as CategoryId) ? (value as CategoryId) : consultant.categories[0];
  return <ConsultantProfileView consultant={consultant} categoryId={categoryId} />;
}

export default function KonsultanProfilPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat profil konsultan...</p>}>
      <Profile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

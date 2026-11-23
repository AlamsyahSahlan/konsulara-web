"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { api, ApiError, errorText } from "@/features/platform/api-client";
import type { CategoryId } from "@/features/sinara/categories";
import { ConsultantProfileView } from "@/features/sinara/consultant-profile";
import type { Consultant } from "@/features/sinara/consultants";

// Profil konsultan sungguhan dimuat dari server karena datanya dapat berubah kapan saja.
export function RemoteProfile({ id, bidang }: { id: string; bidang?: string }) {
  const [profile, setProfile] = useState<{ consultant: Consultant; bookable: boolean } | null>(null);
  const [error, setError] = useState<{ missing: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    api<{ consultant: Consultant; bookable: boolean }>(`/api/consultants/${id}`)
      .then((data) => { if (active) setProfile(data); })
      .catch((failure) => { if (active) setError({ missing: failure instanceof ApiError && failure.status === 404, text: errorText(failure) }); });
    return () => { active = false; };
  }, [id]);

  if (error?.missing) {
    return <EmptyState title="Konsultan tidak ditemukan" description="Profil ini belum diverifikasi atau sudah tidak tersedia." action={<Link href="/konsultan" className={buttonVariants()}>Cari Konsultan</Link>} />;
  }
  if (error) return <Alert tone="error" title={error.text} />;
  if (!profile) return <p role="status" className="text-sm text-muted">Memuat profil konsultan...</p>;
  const consultant = profile.consultant;
  const categoryId = bidang && consultant.categories.includes(bidang as CategoryId) ? (bidang as CategoryId) : consultant.categories[0];
  return <ConsultantProfileView consultant={consultant} categoryId={categoryId} bookable={profile.bookable} />;
}

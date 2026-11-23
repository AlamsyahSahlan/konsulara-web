"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useApi } from "@/features/platform/use-api";
import type { CategoryId } from "@/features/sinara/categories";
import { ConsultantCard, ConsultantMiniCard } from "@/features/sinara/consultant-card";
import type { Consultant } from "@/features/sinara/consultants";
import { recommendConsultants } from "@/features/sinara/diagnosis";

export function usePublicConsultants() {
  return useApi<{ consultants: Consultant[] }>("/api/consultants?includeDemo=1");
}

export function PublicConsultantList({ category, others = [], limit = 3, compact = false }: { category?: CategoryId; others?: readonly CategoryId[]; limit?: number; compact?: boolean }) {
  const { data, error, reload } = usePublicConsultants();
  if (error) return <Alert tone="error" title="Daftar konsultan belum dapat dimuat">{error} <Button size="sm" variant="secondary" onClick={reload}>Coba lagi</Button></Alert>;
  if (!data) return <p role="status" className="text-sm text-muted">Memuat konsultan...</p>;
  const list = category ? recommendConsultants(category, others, limit, data.consultants) : [...data.consultants].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews).slice(0, limit);
  if (list.length === 0) return <p className="text-sm text-muted">Belum ada konsultan yang tersedia{category ? " di bidang ini" : ""}.</p>;
  const Card = compact ? ConsultantMiniCard : ConsultantCard;
  return (
    <ul className={compact ? "grid grid-cols-2 gap-3 sm:grid-cols-3" : "grid gap-4 md:grid-cols-3"}>
      {list.map((consultant) => <li key={consultant.id} className="flex"><Card consultant={consultant} category={category} /></li>)}
    </ul>
  );
}

export function PublicConsultantCount() {
  const { data, error } = usePublicConsultants();
  return error ? <span className="text-xs">Gagal memuat jumlah</span> : data ? data.consultants.length : <span aria-label="Memuat jumlah konsultan">...</span>;
}

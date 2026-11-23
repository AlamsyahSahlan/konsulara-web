"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useApi } from "@/features/platform/use-api";
import { findCategory, type CategoryId } from "@/features/sinara/categories";
import { AnswerForm } from "@/features/sinara/question-thread";

type Pending = { id: string; title: string; body: string; category: CategoryId; seed: boolean };

// Pertanyaan komunitas di bidang konsultan yang belum dijawabnya. Admin melihatnya untuk profil contoh yang dipilih.
export function PortalCommunity({ operatorFor }: { operatorFor?: string }) {
  const query = operatorFor ? `?consultantId=${encodeURIComponent(operatorFor)}` : "";
  const { data, error, reload } = useApi<{ pending: Pending[] }>(`/api/community/pending${query}`);
  const items = data?.pending ?? null;
  const load = reload;
  const [openId, setOpenId] = useState<string | null>(null);

  if (error && !items) return <Alert tone="error" title={error} />;
  if (!items) return <p role="status" className="text-sm text-muted">Memuat pertanyaan...</p>;
  if (items.length === 0) {
    return <EmptyState title="Tidak ada pertanyaan yang menunggu jawabanmu" description="Pertanyaan baru di bidang keahlianmu akan muncul di sini." action={<Link href="/komunitas" className="text-sm font-medium underline underline-offset-4">Buka Komunitas</Link>} />;
  }

  return (
    <ul className="space-y-4">
      {items.map((question) => {
        const open = openId === question.id;
        return (
          <li key={question.id}>
            <Card as="article" className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="info">{findCategory(question.category)?.name}</Badge>
                {question.seed ? <Badge>Contoh</Badge> : null}
              </div>
              <h3 className="font-semibold leading-snug"><Link href={`/komunitas/${question.id}`} className="underline-offset-4 hover:underline">{question.title}</Link></h3>
              <p className="text-sm text-muted">{question.body}</p>
              {open ? <AnswerForm questionId={question.id} consultantId={operatorFor} onDone={() => { setOpenId(null); void load(); }} /> : (
                <Button size="sm" variant="secondary" aria-expanded={false} onClick={() => setOpenId(question.id)}>Jawab pertanyaan ini</Button>
              )}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

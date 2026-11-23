"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";

import { Card } from "@/components/ui/card";
import { api } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { ReportButton } from "@/features/platform/report-button";
import type { ReviewView } from "@/server/platform/reviews";

export function ReviewsList({ consultantId }: { consultantId: string }) {
  const [reviews, setReviews] = useState<ReviewView[] | null>(null);

  useEffect(() => {
    let active = true;
    api<{ reviews: ReviewView[] }>(`/api/consultants/${consultantId}/reviews`)
      .then((data) => { if (active) setReviews(data.reviews); })
      .catch(() => { if (active) setReviews([]); });
    return () => { active = false; };
  }, [consultantId]);

  return (
    <Card as="section" aria-labelledby="ulasan" className="space-y-3">
      <h2 id="ulasan" className="font-semibold">Ulasan pebisnis</h2>
      {!reviews ? <p role="status" className="text-sm text-muted">Memuat ulasan...</p> : reviews.length === 0 ? (
        <p className="text-sm text-muted">Belum ada ulasan. Ulasan hanya bisa ditulis pemesan setelah sesi selesai.</p>
      ) : (
        <ul className="space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="space-y-1 border-b border-border pb-3 last:border-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="inline-flex" role="img" aria-label={`${review.rating} dari 5 bintang`}>
                  {[1, 2, 3, 4, 5].map((value) => <Star key={value} aria-hidden className={`size-4 ${value <= review.rating ? "fill-accent-strong text-accent-strong" : "text-muted"}`} />)}
                </span>
                <span className="font-medium">{review.name}</span>
                <time dateTime={review.createdAt} className="text-xs text-muted">{formatDateTime(review.createdAt)}</time>
              </div>
              <p className="text-sm">{review.text}</p>
              <ReportButton targetType="review" targetId={review.id} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

import { useId } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import type { ActivityEvent } from "@/features/office/types";
import { ACTIVITY_DOT_CLASS, agentName, formatSimTime } from "@/features/office/format";

export type ActivityFeedProps = {
  events: readonly ActivityEvent[];
  title?: string;
  headingLevel?: "h2" | "h3";
  limit?: number;
};

export function ActivityFeed({
  events,
  title = "Aktivitas terbaru",
  headingLevel = "h2",
  limit = 8,
}: ActivityFeedProps) {
  const headingId = useId();
  const visible = events.slice(0, limit);
  const Heading = headingLevel;

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <Heading id={headingId} className="text-base font-semibold">
          {title}
        </Heading>
        <span className="text-sm text-muted">Waktu simulasi</span>
      </div>
      {visible.length === 0 ? (
        <EmptyState
          title="Belum ada aktivitas"
          description="Mulai tugas dari halaman Tugas untuk melihat perkembangannya di sini."
        />
      ) : (
        <ol className="space-y-2">
          {visible.map((event) => (
            <li key={event.id} className="rounded-lg border border-border bg-surface-raised p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${ACTIVITY_DOT_CLASS[event.tone]}`} />
                  <span className="truncate">{agentName(event.agentId)}</span>
                </span>
                <time className="shrink-0 tabular-nums text-sm text-muted">{formatSimTime(event.at)}</time>
              </div>
              <p className="mt-1 text-sm text-muted">{event.message}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

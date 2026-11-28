"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";

import { Alert } from "@/components/ui/alert";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import { findAgent, type AgentId } from "@/features/agents/definitions";
import { ACTIVITY_DOT_CLASS, formatSimTime } from "@/features/office/format";
import { useOfficeSimulation } from "@/features/office/office-provider";
import { STATUS_DESCRIPTION } from "@/features/office/status-presentation";
import type { OfficeTask } from "@/features/office/types";

const RECENT_EVENT_LIMIT = 5;

const AGENT_FEATURE_LINK: Record<AgentId, { href: string; label: string }> = {
  analytics: { href: "/chat", label: "Buka Chat Konsultan" },
  research: { href: "/cek-masalah", label: "Buka Cek Masalah" },
  manager: { href: "/konsultan", label: "Buka Cari Konsultan" },
  review: { href: "/janji", label: "Buka Janji Saya" },
  document: { href: "/janji", label: "Buka Riwayat & Kuitansi" },
  marketing: { href: "/portal-konsultan", label: "Buka Portal Konsultan" },
};

export type AgentDetailPanelProps = {
  agentId: AgentId | null;
  onClose: () => void;
  onFocus: (agentId: AgentId) => void;
};

export function AgentDetailPanel({ agentId, onClose, onFocus }: AgentDetailPanelProps) {
  if (!agentId) {
    return (
      <section aria-labelledby="agent-detail-empty" className="space-y-3">
        <h2 id="agent-detail-empty" className="text-base font-semibold">
          Detail agen
        </h2>
        <EmptyState
          title="Belum ada agen dipilih"
          description="Klik avatar di kantor atau pilih agen dari daftar untuk melihat detailnya."
        />
      </section>
    );
  }

  return <AgentDetailContent agentId={agentId} onClose={onClose} onFocus={onFocus} />;
}

function AgentDetailContent({
  agentId,
  onClose,
  onFocus,
}: {
  agentId: AgentId;
  onClose: () => void;
  onFocus: (agentId: AgentId) => void;
}) {
  const { state, statuses, currentTasks } = useOfficeSimulation();
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const agent = findAgent(agentId);
  const status = statuses[agentId];
  const activeTask = currentTasks[agentId];

  const latestFailure = latestFailedTask(state.tasks, agentId);
  const recentEvents = state.events.filter((event) => event.agentId === agentId).slice(0, RECENT_EVENT_LIMIT);

  useEffect(() => {
    headingRef.current?.focus();
  }, [agentId]);

  if (!agent) {
    return (
      <Alert tone="warning" title="Agen tidak ditemukan">
        Pilih agen lain dari daftar.
      </Alert>
    );
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} ref={headingRef} tabIndex={-1} className="truncate text-lg font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {agent.name}
          </h2>
          <p className="text-sm text-muted">{agent.role}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel detail"
          className="shrink-0 rounded-lg px-2.5 py-1 text-sm text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Tutup
        </button>
      </div>

      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">Status</span>
          <StatusBadge status={status} />
        </div>
        <p className="text-sm text-muted">{STATUS_DESCRIPTION[status]}</p>
      </div>

      {status === "error" && latestFailure ? (
        <Alert tone="error" title={`Gagal - simulasi: ${latestFailure.title}`}>
          {latestFailure.failureMessage}
          <p>Ini skenario demo; tidak ada akses sumber eksternal yang dilakukan.</p>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Tugas saat ini</h3>
        {activeTask ? (
          <div className="space-y-2 rounded-lg border border-border bg-surface-raised p-3">
            <p className="text-sm font-medium">{activeTask.title}</p>
            <ProgressBar value={activeTask.progress} label="Progres tugas" />
          </div>
        ) : (
          <p className="text-sm text-muted">Tidak ada tugas yang sedang berjalan.</p>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Tanggung jawab</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          {agent.responsibilities.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Riwayat aktivitas terbaru</h3>
        {recentEvents.length === 0 ? (
          <p className="text-sm text-muted">Belum ada aktivitas untuk agen ini.</p>
        ) : (
          <ol className="space-y-1.5">
            {recentEvents.map((event) => (
              <li key={event.id} className="flex items-start gap-2 text-sm">
                <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${ACTIVITY_DOT_CLASS[event.tone]}`} />
                <span className="min-w-0 flex-1 text-muted">{event.message}</span>
                <time className="shrink-0 tabular-nums text-muted">{formatSimTime(event.at)}</time>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Link href={AGENT_FEATURE_LINK[agent.id].href} className={buttonVariants({ variant: "secondary", className: "px-3 py-1.5" })}>
          {AGENT_FEATURE_LINK[agent.id].label}
        </Link>
        <button
          type="button"
          onClick={() => onFocus(agent.id)}
          className={buttonVariants({ variant: "ghost", className: "px-3 py-1.5" })}
        >
          Pusatkan kamera
        </button>
      </div>
    </section>
  );
}

function latestFailedTask(tasks: readonly OfficeTask[], agentId: AgentId): OfficeTask | undefined {
  let latest: OfficeTask | undefined;
  for (const task of tasks) {
    if (task.agentId !== agentId || task.status !== "failed") {
      continue;
    }
    if (!latest || (task.finishedAt ?? 0) > (latest.finishedAt ?? 0)) {
      latest = task;
    }
  }
  return latest;
}

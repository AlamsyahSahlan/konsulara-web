import { AGENTS, type AgentId } from "@/features/agents/definitions";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useOfficeSimulation } from "@/features/office/office-provider";
import { AGENT_STATUS_ORDER, STATUS_LABEL } from "@/features/office/status-presentation";
import type { AgentStatus } from "@/features/office/types";
import { cn } from "@/lib/cn";

export type AgentFilter = AgentStatus | "all";

const FILTER_OPTIONS: readonly { value: AgentFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  ...AGENT_STATUS_ORDER.filter((status) => status !== "error").map((status) => ({ value: status, label: STATUS_LABEL[status] })),
];

export function agentMatchesFilter(filter: AgentFilter, status: AgentStatus): boolean {
  return filter === "all" || filter === status;
}

export type AgentListProps = {
  selectedId: AgentId | null;
  filter: AgentFilter;
  onFilterChange: (filter: AgentFilter) => void;
  onSelect: (agentId: AgentId) => void;
  onFocus: (agentId: AgentId) => void;
};

export function AgentList({ selectedId, filter, onFilterChange, onSelect, onFocus }: AgentListProps) {
  const { statuses, currentTasks } = useOfficeSimulation();
  const visibleAgents = AGENTS.filter((agent) => agentMatchesFilter(filter, statuses[agent.id]));

  return (
    <section aria-labelledby="agent-list-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="agent-list-title" className="text-base font-semibold">
          Daftar agen
        </h2>
        <span className="text-sm text-muted">
          {visibleAgents.length} dari {AGENTS.length}
        </span>
      </div>

      <div role="group" aria-label="Filter status agen" className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((option) => {
          const active = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterChange(option.value)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                active
                  ? "border-brand bg-brand-soft text-brand-strong"
                  : "border-border-strong text-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {visibleAgents.length === 0 ? (
        <EmptyState title="Tidak ada agen" description="Tidak ada agen dengan status ini." />
      ) : (
        <ul className="space-y-2">
          {visibleAgents.map((agent) => {
            const status = statuses[agent.id];
            const task = currentTasks[agent.id];
            const selected = selectedId === agent.id;
            return (
              <li
                key={agent.id}
                className={cn(
                  "rounded-lg border p-3",
                  selected ? "border-brand bg-brand-soft/40" : "border-border bg-surface-raised",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{agent.name}</p>
                    <p className="text-sm text-muted">{agent.role}</p>
                  </div>
                  <StatusBadge status={status} />
                </div>
                <p className="mt-2 truncate text-sm text-muted">
                  {task ? task.title : "Tidak ada tugas berjalan"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    aria-pressed={selected}
                    aria-label={`Lihat detail ${agent.name}`}
                    onClick={() => onSelect(agent.id)}
                    className="px-3 py-1.5"
                  >
                    Detail
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Pusatkan kamera ke ${agent.name}`}
                    onClick={() => onFocus(agent.id)}
                    className="px-3 py-1.5"
                  >
                    Pusatkan kamera
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

import { Card } from "@/components/ui/card";
import type { AgentDefinition } from "@/features/agents/definitions";
import { ImplementationStatusBadge } from "@/components/feature/implementation-status-badge";

export function AgentCard({ agent }: { agent: AgentDefinition }) {
  return (
    <Card as="article" className="flex h-full flex-col gap-3">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{agent.role}</p>
        <h3 className="text-lg font-semibold">{agent.name}</h3>
      </header>
      <ul className="list-inside list-disc space-y-1 text-sm text-muted">
        {agent.responsibilities.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-auto pt-2">
        <ImplementationStatusBadge status={agent.status} />
      </div>
    </Card>
  );
}

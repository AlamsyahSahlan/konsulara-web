import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { AgentDefinition, AgentId } from "@/features/agents/definitions";

const AGENT_LINK: Record<AgentId, { href: string; label: string }> = {
  analytics: { href: "/chat", label: "Buka Chat Konsultan" },
  research: { href: "/cek-masalah", label: "Buka Cek Masalah" },
  manager: { href: "/konsultan", label: "Buka Cari Konsultan" },
  review: { href: "/janji", label: "Buka Janji Saya" },
  document: { href: "/janji", label: "Lihat Riwayat & PDF" },
  marketing: { href: "/portal-konsultan", label: "Buka Portal Konsultan" },
};

export function AgentCard({ agent }: { agent: AgentDefinition }) {
  const target = AGENT_LINK[agent.id];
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
        <Link
          href={target.href}
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-strong underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {target.label} <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
    </Card>
  );
}

import type { ReactNode } from "react";

import { PageHeader } from "@/components/ui/page-header";

export function LegalPage({ title, description, updated, children }: { title: string; description: string; updated: string; children: ReactNode }) {
  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title={title} description={description} />
      <p className="text-sm text-muted">Terakhir diperbarui: {updated}</p>
      <div className="space-y-8">{children}</div>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="font-serif text-xl font-semibold">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-foreground">{children}</div>
    </section>
  );
}

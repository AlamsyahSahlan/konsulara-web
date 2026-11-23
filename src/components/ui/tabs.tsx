"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TabItem = { id: string; label: string; content: ReactNode };

export function Tabs({ label, items }: { label: string; items: readonly TabItem[] }) {
  const prefix = useId();
  const [selected, setSelected] = useState(items[0]?.id);
  const active = items.some((item) => item.id === selected) ? selected : items[0]?.id;

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-2 border-b border-border pb-2">
        {items.map((item, index) => (
          <button
            key={item.id}
            id={`${prefix}-tab-${item.id}`}
            type="button"
            role="tab"
            tabIndex={active === item.id ? 0 : -1}
            aria-selected={active === item.id}
            aria-controls={`${prefix}-panel-${item.id}`}
            onClick={() => setSelected(item.id)}
            onKeyDown={(event) => {
              let next: number;
              switch (event.key) {
                case "ArrowRight": next = (index + 1) % items.length; break;
                case "ArrowLeft": next = (index - 1 + items.length) % items.length; break;
                case "Home": next = 0; break;
                case "End": next = items.length - 1; break;
                default: return;
              }
              event.preventDefault();
              setSelected(items[next].id);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
            }}
            className={cn(
              "min-h-10 rounded-md px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              active === item.id ? "bg-brand-soft text-brand-strong" : "text-muted hover:bg-surface-muted",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          id={`${prefix}-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`${prefix}-tab-${item.id}`}
          hidden={active !== item.id}
          tabIndex={0}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}

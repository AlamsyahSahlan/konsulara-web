"use client";

import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

export function Field({ id, label, hint, children, className }: { id: string; label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {hint ? <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function NumberField({
  id, label, hint, value, onChange, prefix, suffix, placeholder,
}: {
  id: string; label: string; hint?: string; value: string; onChange: (value: string) => void;
  prefix?: string; suffix?: string; placeholder?: string;
}) {
  return (
    <Field id={id} label={label} hint={hint}>
      <div className="relative">
        {prefix ? <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{prefix}</span> : null}
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={cn(prefix && "pl-10", suffix && "pr-10")}
        />
        {suffix ? <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{suffix}</span> : null}
      </div>
    </Field>
  );
}

// Kosong dianggap 0; teks yang bukan angka menjadi NaN agar ditolak oleh validasi kalkulator.
export function toNumber(text: string, parse: (text: string) => number | null): number {
  if (text.trim() === "") return 0;
  return parse(text) ?? Number.NaN;
}

export function Metric({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className={cn("rounded-lg border border-border p-3", emphasis ? "bg-brand-soft" : "bg-surface")}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("mt-1 font-semibold", emphasis ? "text-xl text-brand-strong" : "text-base")}>{value}</dd>
    </div>
  );
}

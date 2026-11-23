"use client";

import { useState } from "react";
import { Flag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";

export function ReportButton({ targetType, targetId, label = "Laporkan" }: { targetType: "question" | "answer" | "review" | "consultant"; targetId: string; label?: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  if (!user || user.role === "admin") return null;
  if (state?.tone === "ok") return <span role="status" className="text-xs text-success">{state.text}</span>;

  async function send() {
    try {
      await api("/api/reports", { method: "POST", body: { targetType, targetId, reason } });
      setState({ tone: "ok", text: "Laporan terkirim. Admin akan meninjaunya." });
    } catch (failure) {
      setState({ tone: "error", text: errorText(failure) });
    }
  }

  if (!open) return <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-xs text-muted underline underline-offset-4"><Flag aria-hidden className="size-3" /> {label}</button>;
  return (
    <div className="w-full max-w-md space-y-2 rounded-md border border-border bg-surface p-2">
      <label htmlFor={`lapor-${targetType}-${targetId}`} className="text-xs font-medium">Alasan laporan</label>
      <Input id={`lapor-${targetType}-${targetId}`} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} placeholder="Jelaskan singkat (minimal 10 karakter)" />
      {state?.tone === "error" ? <p role="alert" className="text-xs text-danger">{state.text}</p> : null}
      <div className="flex gap-2"><Button size="sm" onClick={send}>Kirim laporan</Button><Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Batal</Button></div>
    </div>
  );
}

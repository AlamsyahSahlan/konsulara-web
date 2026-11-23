"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { errorText } from "@/features/platform/api-client";

export type AdminActionInput = { reason: string; confirmationName: string };

export function AdminActionDialog({ title, description, actionLabel, confirmationName, destructive = false, children, onConfirm, onClose }: {
  title: string; description: string; actionLabel: string; confirmationName?: string; destructive?: boolean; children?: ReactNode;
  onConfirm: (input: AdminActionInput) => Promise<void>; onClose: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onConfirm({ reason: reason.trim(), confirmationName: name.trim() });
      onClose();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={title} onClose={() => { if (!busy) onClose(); }}>
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-sm leading-relaxed text-muted">{description}</p>
        {children}
        <div className="space-y-1.5">
          <label htmlFor={`${id}-reason`} className="text-sm font-medium">Alasan tindakan</label>
          <Textarea id={`${id}-reason`} value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={300} required disabled={busy} rows={3} />
          <p className="text-xs text-muted">Minimal 10 karakter. Alasan dan akun admin dicatat dalam catatan audit.</p>
        </div>
        {confirmationName ? (
          <div className="space-y-1.5">
            <label htmlFor={`${id}-name`} className="text-sm font-medium">Ketik persis: {confirmationName}</label>
            <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required autoComplete="off" disabled={busy} />
          </div>
        ) : null}
        {error ? <Alert tone="error" title={error} /> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant={destructive ? "destructive" : "primary"} loading={busy} disabled={reason.trim().length < 10 || Boolean(confirmationName && name.trim() !== confirmationName)}>{actionLabel}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Batal</Button>
        </div>
      </form>
    </Modal>
  );
}

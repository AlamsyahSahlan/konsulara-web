"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Clock, Download, Paperclip, Send } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, uploadBinary } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { EscrowStatusBox } from "@/features/sinara/consultant-controls";
import { formatRupiah } from "@/features/sinara/consultants";
import { InvoiceLine } from "@/features/sinara/my-bookings";
import { ORDER_STATUS_LABEL, canTransitionOrder, type OrderStatus } from "@/features/sinara/orders";
import type { OrderView } from "@/server/platform/orders";

const TONE: Record<OrderStatus, BadgeTone> = { menunggu_pembayaran: "warning", menunggu: "warning", diproses: "info", selesai: "success", dibatalkan: "neutral", ditolak: "danger", kedaluwarsa: "neutral" };

function OrderWorkspace({ order, forConsultant, onUpdated }: { order: OrderView; forConsultant: boolean; onUpdated?: () => void }) {
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deliverables = order.deliverables ?? [];
  const canPost = ["diproses", "menunggu"].includes(order.status);

  if (deliverables.length === 0 && !canPost) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (file) {
        const qs = new URLSearchParams({ note: note.trim(), filename: file.name }).toString();
        await uploadBinary(`/api/orders/${order.id}/deliverables?${qs}`, file);
      } else {
        await api(`/api/orders/${order.id}/deliverables`, { method: "POST", body: { note: note.trim() } });
      }
      setNote("");
      setFile(null);
      onUpdated?.();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-3 text-sm">
      <p className="font-semibold">Ruang Kerja & Kiriman Hasil Jasa</p>
      {deliverables.length > 0 ? (
        <ul className="space-y-2">
          {deliverables.map((item) => (
            <li key={item.id} className="rounded-md bg-surface-muted p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span className="font-semibold text-foreground">{item.senderName}</span>
                <span>{formatDateTime(item.createdAt)}</span>
              </div>
              <p className="mt-1 whitespace-pre-line">{item.note}</p>
              {item.filename ? (
                <a
                  href={`/api/orders/${order.id}/deliverables/${item.id}`}
                  className={buttonVariants({ variant: "secondary", size: "sm", className: "mt-2" })}
                >
                  <Download aria-hidden className="size-3.5" /> Unduh {item.filename}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">Belum ada catatan atau berkas hasil kerja yang dikirim.</p>
      )}
      {canPost && onUpdated ? (
        <form onSubmit={submit} className="space-y-2 border-t border-border pt-2" noValidate>
          <Textarea
            rows={2}
            maxLength={1500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={forConsultant ? "Kirim perkembangan atau penjelasan hasil kerja..." : "Kirim data tambahan atau tanggapan untuk konsultan..."}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-brand">
              <Paperclip aria-hidden className="size-3.5" />
              <span>{file ? file.name : "Lampirkan berkas hasil (PDF/CSV/Gambar, maks 1 MB)"}</span>
              <input
                type="file"
                accept="application/pdf,text/csv,image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
            <Button type="submit" size="sm" loading={busy} disabled={!note.trim()}>
              <Send aria-hidden className="size-3.5" /> Kirim
            </Button>
          </div>
          {error ? <Alert tone="error" title={error} /> : null}
        </form>
      ) : null}
    </div>
  );
}

export function OrderSummary({ order, actions, forConsultant = false, onRefresh }: { order: OrderView; actions?: ReactNode; forConsultant?: boolean; onRefresh?: () => void }) {
  return (
    <Card as="article" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-semibold"><Link href={`/jasa/${order.serviceId}`} className="underline-offset-4 hover:underline">{order.serviceTitle}</Link></h3>
          <p className="text-sm text-muted">{forConsultant ? `Pemesan: ${order.contactName}` : order.consultantName}</p>
        </div>
        <Badge tone={TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <li>{formatRupiah(order.priceIdr)}</li>
        <li className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-4" /> Dipesan {formatDateTime(order.createdAt)}</li>
      </ul>
      <p className="whitespace-pre-line rounded-md bg-surface-muted p-3 text-sm">{order.notes}</p>
      <OrderWorkspace order={order} forConsultant={forConsultant} onUpdated={onRefresh} />
      {!forConsultant && order.invoice ? <InvoiceLine invoice={order.invoice} /> : null}
      {order.escrow ? (
        <EscrowStatusBox
          escrow={order.escrow}
          onConfirmRelease={!forConsultant && order.escrow.canConfirmRelease ? async () => {
            await api(`/api/orders/${order.id}/action`, { method: "POST", body: { action: "confirm_complete" } });
            onRefresh?.();
          } : undefined}
          onDispute={!forConsultant && order.escrow.canDispute ? async (reason) => {
            await api(`/api/orders/${order.id}/action`, { method: "POST", body: { action: "dispute", reason } });
            onRefresh?.();
          } : undefined}
        />
      ) : null}
      {actions ? <div className="flex flex-wrap gap-2 pt-1">{actions}</div> : null}
    </Card>
  );
}

async function act(id: string, action: string, extra?: Record<string, string>) {
  await api(`/api/orders/${id}/action`, { method: "POST", body: { action, ...extra } });
}

function useOrderList(path: string) {
  const { data, error, reload } = useApi<{ orders: OrderView[] }>(path, 30000);
  return { orders: data?.orders ?? null, error, load: reload };
}

export function MyOrders() {
  const { orders, error, load } = useOrderList("/api/orders");
  const [failure, setFailure] = useState<string | null>(null);
  if (error && !orders) return <Alert tone="error" title={error} />;
  if (!orders) return <p role="status" className="text-sm text-muted">Memuat pesanan...</p>;
  if (orders.length === 0) {
    return <EmptyState title="Belum ada pesanan jasa" description="Pesan jasa siap pakai dari konsultan." action={<Link href="/jasa" className={buttonVariants()}>Lihat Jasa</Link>} />;
  }
  return (
    <div className="space-y-3">
      {failure ? <Alert tone="error" title={failure} /> : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {orders.map((order) => (
          <li key={order.id} className="flex">
            <div className="w-full">
              <OrderSummary
                order={order}
                onRefresh={() => { void load(); }}
                actions={["menunggu_pembayaran", "menunggu"].includes(order.status) ? (
                  <Button variant="secondary" size="sm" onClick={async () => { try { await act(order.id, "cancel"); setFailure(null); await load(); } catch (e) { setFailure(errorText(e)); } }}>Batalkan pesanan</Button>
                ) : null}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OperatorActions({ order, onDone }: { order: OrderView; onDone: () => void }) {
  const [mode, setMode] = useState<"reject" | "complete" | null>(null);
  const [reason, setReason] = useState("");
  const [deliverableNote, setDeliverableNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function run(action: string, extra?: Record<string, string>) {
    try { await act(order.id, action, extra); setError(null); setMode(null); onDone(); } catch (failure) { setError(errorText(failure)); }
  }

  return (
    <>
      {canTransitionOrder(order.status, "diproses") ? <Button size="sm" onClick={() => run("accept")}>Terima dan proses</Button> : null}
      {canTransitionOrder(order.status, "ditolak") && mode !== "reject" ? <Button size="sm" variant="secondary" onClick={() => setMode("reject")}>Tolak</Button> : null}
      {canTransitionOrder(order.status, "selesai") ? (
        <>
          <Button size="sm" onClick={() => run("complete", deliverableNote.trim() ? { deliverableNote: deliverableNote.trim() } : undefined)}>Tandai selesai</Button>
          {mode !== "complete" ? (
            <Button size="sm" variant="secondary" onClick={() => setMode("complete")}>Tulis ringkasan akhir</Button>
          ) : null}
        </>
      ) : null}
      {mode === "complete" ? (
        <div className="w-full space-y-2 rounded-md border border-border p-3">
          <label htmlFor={`selesai-${order.id}`} className="text-sm font-medium">Ringkasan hasil pekerjaan untuk pemesan</label>
          <Textarea id={`selesai-${order.id}`} rows={2} value={deliverableNote} maxLength={1500} onChange={(e) => setDeliverableNote(e.target.value)} placeholder="Jelaskan hasil pekerjaan yang sudah dikirimkan..." />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => run("complete", deliverableNote.trim() ? { deliverableNote: deliverableNote.trim() } : undefined)}>Kirim & Selesaikan</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Tutup</Button>
          </div>
        </div>
      ) : null}
      {mode === "reject" ? (
        <div className="w-full space-y-2 rounded-md border border-border p-3">
          <label htmlFor={`tolak-${order.id}`} className="text-sm font-medium">Alasan penolakan</label>
          <Input id={`tolak-${order.id}`} value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} />
          <div className="flex gap-2"><Button size="sm" variant="destructive" onClick={() => run("reject", { reason })}>Tolak pesanan</Button><Button size="sm" variant="ghost" onClick={() => setMode(null)}>Batal</Button></div>
        </div>
      ) : null}
      {error ? <div className="w-full"><Alert tone="error" title={error} /></div> : null}
    </>
  );
}

// Pesanan jasa milik profil contoh ditangani admin sebagai operator.
export function PortalOrders({ consultantId }: { consultantId: string }) {
  const { orders, error, load } = useOrderList(`/api/portal/orders?consultantId=${encodeURIComponent(consultantId)}`);
  if (error && !orders) return <Alert tone="error" title={error} />;
  if (!orders) return <p role="status" className="text-sm text-muted">Memuat pesanan...</p>;
  if (orders.length === 0) return <EmptyState title="Belum ada pesanan jasa yang sudah dibayar untuk profil ini" description="Pesanan baru muncul di sini setelah pemesan membayar." />;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {orders.map((order) => (
        <li key={order.id} className="flex"><div className="w-full"><OrderSummary forConsultant order={order} onRefresh={() => { void load(); }} actions={<OperatorActions order={order} onDone={() => { void load(); }} />} /></div></li>
      ))}
    </ul>
  );
}

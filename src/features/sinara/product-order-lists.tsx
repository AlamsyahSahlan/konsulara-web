"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Clock, Download, Truck } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { formatRupiah } from "@/features/sinara/consultants";
import { InvoiceLine } from "@/features/sinara/my-bookings";
import { PRODUCT_ORDER_STATUS_LABEL, canTransitionProductOrder, type ProductOrderStatus } from "@/features/sinara/products";
import type { ProductOrderView } from "@/server/platform/product-orders";

const TONE: Record<ProductOrderStatus, BadgeTone> = { menunggu_pembayaran: "warning", diproses: "info", dikirim: "info", selesai: "success", dibatalkan: "neutral", kedaluwarsa: "neutral" };

async function act(id: string, body: { action: string; tracking?: string; reason?: string }) {
  await api(`/api/product-orders/${id}/action`, { method: "POST", body });
}

function ProductOrderSummary({ order, actions, forOperator = false }: { order: ProductOrderView; actions?: ReactNode; forOperator?: boolean }) {
  return (
    <Card as="article" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-semibold">{forOperator ? `Pemesan: ${order.contactName}` : `Pesanan ${formatRupiah(order.totalIdr)}`}</h3>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Clock aria-hidden className="size-4" /> Dipesan {formatDateTime(order.createdAt)}</p>
        </div>
        <Badge tone={TONE[order.status]}>{PRODUCT_ORDER_STATUS_LABEL[order.status]}</Badge>
      </div>
      <ul className="space-y-1 text-sm">
        {order.items.map((item) => (
          <li key={item.productId} className="flex justify-between gap-3">
            <span className="min-w-0"><Link href={`/toko/${item.productId}`} className="underline-offset-4 hover:underline">{item.title}</Link> <span className="text-muted">x{item.qty}</span></span>
            <span className="shrink-0 text-muted">{formatRupiah(item.unitPriceIdr * item.qty)}</span>
          </li>
        ))}
        {order.shippingIdr > 0 ? <li className="flex justify-between gap-3 text-muted"><span>Ongkos kirim</span><span>{formatRupiah(order.shippingIdr)}</span></li> : null}
      </ul>
      {order.hasPhysical ? (
        <p className="flex gap-2 rounded-md bg-surface-muted p-3 text-sm"><Truck aria-hidden className="mt-0.5 size-4 shrink-0" /><span className="whitespace-pre-line">{order.contactName}, {order.phone}{"\n"}{order.address}{order.tracking ? `\nNomor resi: ${order.tracking}` : ""}</span></p>
      ) : null}
      {order.downloads.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Berkas digital</p>
          <ul className="flex flex-wrap gap-2">
            {order.downloads.map((file) => (
              <li key={file.slug}>
                <a href={`/api/product-orders/${order.id}/download/${file.slug}`} download className={buttonVariants({ variant: "secondary", size: "sm" })}>
                  <Download aria-hidden className="size-4" /> {file.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {!forOperator && order.invoice ? <InvoiceLine invoice={order.invoice} /> : null}
      {actions ? <div className="flex flex-wrap gap-2 pt-1">{actions}</div> : null}
    </Card>
  );
}

function useProductOrders(path: string) {
  const { data, error, reload } = useApi<{ orders: ProductOrderView[] }>(path, 30000);
  return { orders: data?.orders ?? null, error, load: reload };
}

export function MyProductOrders() {
  const { orders, error, load } = useProductOrders("/api/product-orders");
  const [failure, setFailure] = useState<string | null>(null);

  async function run(id: string, action: "cancel" | "complete") {
    try { await act(id, { action }); setFailure(null); await load(); } catch (e) { setFailure(errorText(e)); }
  }

  if (error && !orders) return <Alert tone="error" title={error} />;
  if (!orders) return <p role="status" className="text-sm text-muted">Memuat pesanan produk...</p>;
  if (orders.length === 0) return <EmptyState title="Belum ada pesanan produk" description="Belanja buku konsultasi dan pengembangan bisnis di Toko." action={<Link href="/toko" className={buttonVariants()}>Lihat Toko</Link>} />;
  return (
    <div className="space-y-3">
      {failure ? <Alert tone="error" title={failure} /> : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {orders.map((order) => (
          <li key={order.id} className="flex">
            <div className="w-full">
              <ProductOrderSummary
                order={order}
                actions={
                  <>
                    {canTransitionProductOrder(order.status, "dibatalkan") ? <Button variant="secondary" size="sm" onClick={() => run(order.id, "cancel")}>Batalkan pesanan</Button> : null}
                    {order.status === "dikirim" ? <Button size="sm" onClick={() => run(order.id, "complete")}>Pesanan sudah saya terima</Button> : null}
                  </>
                }
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OperatorActions({ order, onDone }: { order: ProductOrderView; onDone: () => void }) {
  const [tracking, setTracking] = useState("");
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(body: { action: string; tracking?: string; reason?: string }) {
    try { await act(order.id, body); setError(null); setCancelling(false); onDone(); } catch (e) { setError(errorText(e)); }
  }

  return (
    <>
      {order.status === "diproses" ? (
        <div className="w-full space-y-2">
          <label htmlFor={`resi-${order.id}`} className="text-sm font-medium">Nomor resi (opsional)</label>
          <div className="flex gap-2">
            <Input id={`resi-${order.id}`} value={tracking} maxLength={60} onChange={(event) => setTracking(event.target.value)} />
            <Button size="sm" onClick={() => run({ action: "ship", ...(tracking.trim() ? { tracking } : {}) })}>Tandai dikirim</Button>
          </div>
        </div>
      ) : null}
      {order.status === "dikirim" ? <Button size="sm" onClick={() => run({ action: "complete" })}>Tandai selesai</Button> : null}
      {canTransitionProductOrder(order.status, "dibatalkan") && !cancelling ? <Button size="sm" variant="secondary" onClick={() => setCancelling(true)}>Batalkan</Button> : null}
      {cancelling ? (
        <div className="w-full space-y-2">
          <label htmlFor={`batal-${order.id}`} className="text-sm font-medium">Alasan pembatalan</label>
          <Input id={`batal-${order.id}`} value={reason} minLength={10} maxLength={300} onChange={(event) => setReason(event.target.value)} />
          <p className="text-xs text-muted">Minimal 10 karakter. Alasan dicatat dalam audit; invoice dan riwayat tetap tersimpan.</p>
          <div className="flex gap-2"><Button size="sm" variant="destructive" disabled={reason.trim().length < 10} onClick={() => run({ action: "cancel", reason })}>Batalkan pesanan</Button><Button size="sm" variant="ghost" onClick={() => setCancelling(false)}>Kembali</Button></div>
        </div>
      ) : null}
      {error ? <div className="w-full"><Alert tone="error" title={error} /></div> : null}
    </>
  );
}

// Pesanan berisi barang fisik yang sudah dibayar: admin mengemas, mengirim, dan menyelesaikannya.
export function ProductOrdersPanel() {
  const { orders, error, load } = useProductOrders("/api/portal/product-orders");
  if (error && !orders) return <Alert tone="error" title={error} />;
  if (!orders) return <p role="status" className="text-sm text-muted">Memuat pesanan produk...</p>;
  if (orders.length === 0) return <EmptyState title="Belum ada pesanan barang fisik yang sudah dibayar" description="Pesanan baru muncul di sini setelah pembeli membayar." />;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {orders.map((order) => (
        <li key={order.id} className="flex"><div className="w-full"><ProductOrderSummary forOperator order={order} actions={<OperatorActions order={order} onDone={() => { void load(); }} />} /></div></li>
      ))}
    </ul>
  );
}

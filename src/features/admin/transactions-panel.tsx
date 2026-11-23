"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminActionDialog } from "@/features/admin/action-dialog";
import { api } from "@/features/platform/api-client";
import { useApi } from "@/features/platform/use-api";
import { BookingSummary } from "@/features/sinara/my-bookings";
import { OrderSummary } from "@/features/sinara/order-lists";
import type { BookingView } from "@/server/platform/bookings";
import type { OrderView } from "@/server/platform/orders";

export function TransactionsPanel() {
  const { data, error, reload } = useApi<{ bookings: BookingView[]; orders: OrderView[] }>("/api/admin/transactions");
  const [modal, setModal] = useState<{ kind: "bookings" | "orders"; id: string; action: "cancel" | "resolve_dispute_refund" | "resolve_dispute_release" } | null>(null);
  return (
    <div className="space-y-6">
      <Alert tone="info" title="Transaksi tidak dapat dihapus">Admin dapat membatalkan sesi atau jasa aktif serta memutuskan sengketa dana (kembalikan penuh ke pemesan atau lepas ke konsultan) dengan alasan tercatat. Invoice, chat, dan riwayat tetap tersimpan.</Alert>
      {error ? <Alert tone="error" title={error} /> : null}
      {!data ? <p role="status">Memuat transaksi...</p> : (
        <>
          <section className="space-y-3"><h3 className="font-semibold">Janji konsultasi</h3>
            {data.bookings.length === 0 ? <EmptyState title="Belum ada janji" /> : <ul className="grid gap-3 md:grid-cols-2">
              {data.bookings.map((booking) => (
                <li key={booking.id}>
                  <BookingSummary
                    booking={booking}
                    actions={
                      <>
                        {["menunggu_pembayaran", "menunggu", "dikonfirmasi"].includes(booking.status) ? (
                          <Button size="sm" variant="secondary" onClick={() => setModal({ kind: "bookings", id: booking.id, action: "cancel" })}>Batalkan sesi</Button>
                        ) : null}
                        {booking.escrow?.status === "sengketa" ? (
                          <>
                            <Button size="sm" variant="destructive" onClick={() => setModal({ kind: "bookings", id: booking.id, action: "resolve_dispute_refund" })}>Sengketa: Kembalikan Dana</Button>
                            <Button size="sm" variant="secondary" onClick={() => setModal({ kind: "bookings", id: booking.id, action: "resolve_dispute_release" })}>Sengketa: Lepas ke Konsultan</Button>
                          </>
                        ) : null}
                      </>
                    }
                  />
                </li>
              ))}
            </ul>}
          </section>
          <section className="space-y-3"><h3 className="font-semibold">Pesanan jasa</h3>
            {data.orders.length === 0 ? <EmptyState title="Belum ada pesanan jasa" /> : <ul className="grid gap-3 md:grid-cols-2">
              {data.orders.map((order) => (
                <li key={order.id}>
                  <OrderSummary
                    order={order}
                    actions={
                      <>
                        {["menunggu_pembayaran", "menunggu", "diproses"].includes(order.status) ? (
                          <Button size="sm" variant="secondary" onClick={() => setModal({ kind: "orders", id: order.id, action: "cancel" })}>Batalkan jasa</Button>
                        ) : null}
                        {order.escrow?.status === "sengketa" ? (
                          <>
                            <Button size="sm" variant="destructive" onClick={() => setModal({ kind: "orders", id: order.id, action: "resolve_dispute_refund" })}>Sengketa: Kembalikan Dana</Button>
                            <Button size="sm" variant="secondary" onClick={() => setModal({ kind: "orders", id: order.id, action: "resolve_dispute_release" })}>Sengketa: Lepas ke Konsultan</Button>
                          </>
                        ) : null}
                      </>
                    }
                  />
                </li>
              ))}
            </ul>}
          </section>
        </>
      )}
      {modal ? (
        <AdminActionDialog
          title={modal.action === "cancel" ? "Batalkan transaksi" : modal.action === "resolve_dispute_refund" ? "Setujui komplain & kembalikan dana" : "Lepas dana ke konsultan"}
          description="Tulis alasan keputusan Admin (minimal 10 karakter). Pemberitahuan dikirim ke pihak terkait dan dicatat di log audit."
          actionLabel={modal.action === "cancel" ? "Konfirmasi pembatalan" : "Simpan keputusan"}
          destructive={modal.action !== "resolve_dispute_release"}
          onClose={() => setModal(null)}
          onConfirm={async ({ reason }) => {
            await api(`/api/${modal.kind}/${modal.id}/action`, { method: "POST", body: { action: modal.action, reason } });
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

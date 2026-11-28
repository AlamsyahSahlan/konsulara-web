"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CalendarDays, Clock, MessageCircle, Star, Video } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { formatDateTime, INVOICE_STATUS_LABEL } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { BOOKING_STATUS_LABEL, formatDateLabel, type BookingStatus } from "@/features/sinara/booking";
import { findCategory } from "@/features/sinara/categories";
import { EscrowStatusBox } from "@/features/sinara/consultant-controls";
import { CHANNEL_LABEL, formatRupiah } from "@/features/sinara/consultants";
import type { BookingView } from "@/server/platform/bookings";

export const STATUS_TONE: Record<BookingStatus, BadgeTone> = {
  menunggu_pembayaran: "warning",
  menunggu: "warning",
  dikonfirmasi: "success",
  selesai: "info",
  dibatalkan: "neutral",
  ditolak: "danger",
  kedaluwarsa: "neutral",
};

const INVOICE_TONE: Record<string, BadgeTone> = { belum_dibayar: "warning", dibayar: "success", kedaluwarsa: "neutral", dikembalikan: "info", dibatalkan: "neutral" };

export function InvoiceLine({ invoice }: { invoice: NonNullable<BookingView["invoice"]> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-2 text-sm">
      <span className="font-medium">{invoice.number}</span>
      <Badge tone={INVOICE_TONE[invoice.status] ?? "neutral"}>{INVOICE_STATUS_LABEL[invoice.status] ?? invoice.status}</Badge>
      <Link href={`/invoice/${invoice.id}`} className="ml-auto text-sm font-medium underline underline-offset-4">
        {invoice.status === "belum_dibayar" ? "Bayar sekarang" : "Lihat invoice"}
      </Link>
    </div>
  );
}

// Ringkasan satu janji. Dipakai pebisnis (Janji Saya) dan konsultan (Portal).
export function BookingSummary({ booking, actions, forConsultant = false }: { booking: BookingView; actions?: ReactNode; forConsultant?: boolean }) {
  const category = booking.categoryId ? findCategory(booking.categoryId) : null;
  return (
    <Card as="article" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-semibold">
            {forConsultant ? booking.contactName : <Link href={`/konsultan/${booking.consultantId}`} className="underline-offset-4 hover:underline">{booking.consultantName}</Link>}
          </h3>
          <p className="text-sm text-muted">{forConsultant ? `Pemesan sesi · ${booking.consultantName}` : booking.consultantTitle}</p>
        </div>
        <Badge tone={STATUS_TONE[booking.status]}>{BOOKING_STATUS_LABEL[booking.status]}</Badge>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <li className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden className="size-4" /> {formatDateLabel(booking.date)}</li>
        <li className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-4" /> {booking.time}</li>
        <li className="inline-flex items-center gap-1.5"><Video aria-hidden className="size-4" /> {CHANNEL_LABEL[booking.channel]}</li>
        <li>{formatRupiah(booking.priceIdr)}</li>
      </ul>
      {category ? <p className="text-xs font-medium text-brand-strong">Bidang: {category.name}</p> : null}
      <p className="whitespace-pre-line rounded-md bg-surface-muted p-3 text-sm">{booking.topic}</p>
      {booking.meetingInfo ? (
        <div className="rounded-md border border-brand/30 bg-brand-soft/60 px-3 py-2 text-sm">
          <p className="text-xs font-semibold text-brand">Info Pertemuan / Tautan Konsultasi</p>
          <p className="break-words">{booking.meetingInfo}</p>
        </div>
      ) : null}
      {booking.summaryNote ? (
        <div className="rounded-md border border-success/40 bg-success-soft/50 px-3 py-2 text-sm">
          <p className="text-xs font-semibold text-success">Catatan Hasil & Langkah Tindak Lanjut Konsultan</p>
          <p className="whitespace-pre-line">{booking.summaryNote}</p>
        </div>
      ) : null}
      {booking.proposedSchedule ? (
        <Alert tone="warning" title={`Usulan jadwal baru: ${formatDateLabel(booking.proposedSchedule.date)} pukul ${booking.proposedSchedule.time}`}>
          Alasan konsultan: {booking.proposedSchedule.reason}
        </Alert>
      ) : null}
      {!forConsultant && booking.status === "menunggu" ? (
        <p className="rounded-md border border-border bg-surface-muted px-3 py-2 text-xs text-muted">
          Kamu belum perlu membayar sekarang. Tagihan baru muncul setelah konsultan menyetujui permintaanmu (batas bayar 1 jam).
        </p>
      ) : null}
      {forConsultant && booking.status === "menunggu_pembayaran" ? (
        <p className="rounded-md border border-border bg-surface-muted px-3 py-2 text-xs text-muted">
          Sudah kamu setujui. Menunggu klien menyelesaikan pembayaran dalam 1 jam agar Ruang Chat terbuka.
        </p>
      ) : null}
      {!forConsultant && booking.invoice ? <InvoiceLine invoice={booking.invoice} /> : null}
      {booking.escrow ? (
        <EscrowStatusBox
          escrow={booking.escrow}
          onConfirmRelease={!forConsultant && booking.escrow.canConfirmRelease ? async () => {
            await api(`/api/bookings/${booking.id}/action`, { method: "POST", body: { action: "confirm_complete" } });
            window.dispatchEvent(new Event("focus"));
          } : undefined}
          onDispute={!forConsultant && booking.escrow.canDispute ? async (reason) => {
            await api(`/api/bookings/${booking.id}/action`, { method: "POST", body: { action: "dispute", reason } });
            window.dispatchEvent(new Event("focus"));
          } : undefined}
        />
      ) : null}
      {booking.conversationId ? (
        <Link href={`/konsultasi/${booking.conversationId}`} className={buttonVariants({ variant: "secondary", size: "sm", className: "w-fit" })}>
          <MessageCircle aria-hidden className="size-4" /> {booking.status === "dikonfirmasi" ? "Buka Ruang Chat" : "Lihat riwayat chat"}
        </Link>
      ) : null}
      {actions ? <div className="flex flex-wrap gap-2 pt-1">{actions}</div> : null}
    </Card>
  );
}

function ReviewForm({ bookingId, onDone }: { bookingId: string; onDone: () => void }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/bookings/${bookingId}/review`, { method: "POST", body: { rating, text } });
      onDone();
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Beri penilaian</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
              <input type="radio" name={`rating-${bookingId}`} value={value} checked={rating === value} onChange={() => setRating(value)} className="sr-only" />
              <Star aria-hidden className={`size-6 ${value <= rating ? "fill-accent-strong text-accent-strong" : "text-muted"}`} />
              <span className="sr-only">{value} bintang</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <label htmlFor={`ulasan-${bookingId}`} className="text-sm font-medium">Ulasanmu</label>
        <Textarea id={`ulasan-${bookingId}`} rows={3} value={text} maxLength={500} onChange={(event) => setText(event.target.value)} placeholder="Ceritakan apa yang terbantu dari sesi ini (minimal 10 karakter)." />
      </div>
      {error ? <Alert tone="error" title={error} /> : null}
      <Button size="sm" loading={busy} onClick={send}>Kirim ulasan</Button>
    </div>
  );
}

function CancelControl({ booking, onDone }: { booking: BookingView; onDone: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/bookings/${booking.id}/action`, { method: "POST", body: { action: "cancel" } });
      onDone();
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  const note = booking.consultantNoShow
    ? "Konsultan belum hadir atau membalas 30 menit lewat dari jadwal. Pembayaran dikembalikan penuh 100% (simulasi)."
    : booking.cancelRefund === "tidak"
      ? "Sesi sudah dikonfirmasi dan jadwal belum lewat, jadi pembayaran tidak dikembalikan bila kamu membatalkan sepihak."
      : booking.invoice?.status === "dibayar" ? "Pembayaran dikembalikan penuh (simulasi)." : "Pemesanan dibatalkan dan jadwal dilepas.";

  if (!confirming) return <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}>Batalkan janji</Button>;
  return (
    <div className="w-full space-y-2 rounded-md border border-border p-3">
      <p className="text-sm">{note} Lanjutkan?</p>
      {error ? <Alert tone="error" title={error} /> : null}
      <div className="flex gap-2">
        <Button size="sm" variant="destructive" loading={busy} onClick={cancel}>Ya, batalkan</Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Tidak jadi</Button>
      </div>
    </div>
  );
}

function RescheduleResponse({ bookingId, paid, onDone }: { bookingId: string; paid: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function respond(action: "accept_reschedule" | "decline_reschedule") {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/bookings/${bookingId}/action`, { method: "POST", body: { action } });
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={busy} onClick={() => respond("accept_reschedule")}>{paid ? "Setujui Jadwal Baru" : "Setujui & Lanjut Bayar"}</Button>
        <Button size="sm" variant="secondary" loading={busy} onClick={() => respond("decline_reschedule")}>{paid ? "Tolak & Kembalikan Dana" : "Tolak & Batalkan"}</Button>
      </div>
      {error ? <Alert tone="error" title={error} /> : null}
    </div>
  );
}

export function MyBookings() {
  const { data, error, reload } = useApi<{ bookings: BookingView[] }>("/api/bookings", 30000);
  const bookings = data?.bookings ?? null;
  const load = reload;
  const [reviewing, setReviewing] = useState<string | null>(null);

  if (error && !bookings) return <Alert tone="error" title={error} />;
  if (!bookings) return <p role="status" className="text-sm text-muted">Memuat janji...</p>;
  if (bookings.length === 0) {
    return (
      <EmptyState
        title="Belum ada janji"
        description="Cari konsultan yang cocok lalu pilih jadwal sesi."
        action={<Link href="/konsultan" className={buttonVariants()}>Cari Konsultan</Link>}
      />
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {bookings.map((booking) => (
        <li key={booking.id} className="flex">
          <div className="w-full">
            <BookingSummary
              booking={booking}
              actions={
                <>
                  {booking.proposedSchedule && ["menunggu", "dikonfirmasi"].includes(booking.status) ? (
                    <RescheduleResponse bookingId={booking.id} paid={booking.status === "dikonfirmasi"} onDone={() => { void load(); }} />
                  ) : null}
                  {["menunggu_pembayaran", "menunggu", "dikonfirmasi"].includes(booking.status) ? <CancelControl booking={booking} onDone={() => { void load(); }} /> : null}
                  {booking.canReview ? (reviewing === booking.id
                    ? <ReviewForm bookingId={booking.id} onDone={() => { setReviewing(null); void load(); }} />
                    : <Button size="sm" onClick={() => setReviewing(booking.id)}><Star aria-hidden className="size-4" /> Beri ulasan</Button>) : null}
                  {booking.reviewed ? <Badge tone="success">Ulasan terkirim</Badge> : null}
                  {booking.status === "kedaluwarsa" ? <span className="text-xs text-muted">Dibuat {formatDateTime(booking.createdAt)}. Waktu pembayaran habis, jadwal sudah dilepas.</span> : null}
                </>
              }
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { useApi } from "@/features/platform/use-api";
import { canTransition } from "@/features/sinara/booking";
import { BookingSummary } from "@/features/sinara/my-bookings";
import type { BookingView } from "@/server/platform/bookings";

function Actions({ booking, onDone }: { booking: BookingView; onDone: () => void }) {
  const [mode, setMode] = useState<"confirm" | "reject" | "cancel" | "reschedule" | "complete" | null>(null);
  const [reason, setReason] = useState("");
  const [meetingInfo, setMeetingInfo] = useState(booking.meetingInfo ?? "");
  const [summaryNote, setSummaryNote] = useState("");
  const [proposedDate, setProposedDate] = useState(booking.date);
  const [proposedTime, setProposedTime] = useState(booking.time);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/bookings/${booking.id}/action`, { method: "POST", body });
      setMode(null);
      setReason("");
      onDone();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  const needsMeetingDetail = booking.channel !== "chat";

  return (
    <>
      {canTransition(booking.status, "menunggu_pembayaran") && mode !== "confirm" ? (
        <Button size="sm" loading={busy} onClick={() => (needsMeetingDetail ? setMode("confirm") : void run({ action: "confirm" }))}>
          Terima sesi
        </Button>
      ) : null}
      {canTransition(booking.status, "ditolak") && mode !== "reject" ? (
        <Button size="sm" variant="secondary" onClick={() => setMode("reject")}>Tolak</Button>
      ) : null}
      {["menunggu", "dikonfirmasi"].includes(booking.status) && mode !== "reschedule" ? (
        <Button size="sm" variant="secondary" onClick={() => setMode("reschedule")}>Usulkan Jadwal Lain</Button>
      ) : null}
      {canTransition(booking.status, "selesai") && mode !== "complete" ? (
        <Button size="sm" onClick={() => setMode("complete")}>Tandai selesai</Button>
      ) : null}
      {["menunggu_pembayaran", "dikonfirmasi"].includes(booking.status) && mode !== "cancel" ? (
        <Button size="sm" variant="secondary" onClick={() => setMode("cancel")}>Batalkan sesi</Button>
      ) : null}

      {mode === "confirm" ? (
        <div className="w-full space-y-2 rounded-md border border-border p-3">
          <label htmlFor={`info-${booking.id}`} className="text-sm font-medium">
            {booking.channel === "tatap-muka" ? "Lokasi pertemuan tatap muka" : booking.channel === "video" ? "Tautan panggilan video (Zoom / Google Meet)" : "Nomor kontak / petunjuk telepon"}
          </label>
          <Input
            id={`info-${booking.id}`}
            maxLength={300}
            value={meetingInfo}
            onChange={(event) => setMeetingInfo(event.target.value)}
            placeholder={booking.channel === "tatap-muka" ? "Contoh: Kafe Kopi Kenangan Jl. Sudirman pukul sesuai jadwal" : "Contoh: https://meet.google.com/..."}
          />
          <div className="flex gap-2">
            <Button size="sm" loading={busy} onClick={() => run({ action: "confirm", ...(meetingInfo.trim() ? { meetingInfo: meetingInfo.trim() } : {}) })}>
              Setujui &amp; Kirim Tagihan
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Batal</Button>
          </div>
          <p className="text-xs text-muted">Setelah disetujui, klien diberi waktu 1 jam untuk membayar. Ruang Chat otomatis terbuka begitu klien melunasi tagihan.</p>
        </div>
      ) : null}

      {mode === "reschedule" ? (
        <div className="w-full space-y-2 rounded-md border border-border p-3">
          <p className="text-sm font-medium">Usulkan tanggal & jam pengganti kepada pemesan</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input type="date" value={proposedDate} onChange={(e) => setProposedDate(e.target.value)} aria-label="Tanggal pengganti" />
            <Input type="time" value={proposedTime} onChange={(e) => setProposedTime(e.target.value)} aria-label="Jam pengganti" />
          </div>
          <Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Alasan pindah jadwal (mis. ada rapat mendadak)" />
          <p className="text-xs text-muted">Pemesan dapat menyetujui jadwal baru atau menolak dengan pengembalian dana penuh.</p>
          <div className="flex gap-2">
            <Button size="sm" loading={busy} onClick={() => run({ action: "propose_reschedule", proposedDate, proposedTime, reason })}>Kirim Usulan Jadwal</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Batal</Button>
          </div>
        </div>
      ) : null}

      {mode === "complete" ? (
        <div className="w-full space-y-2 rounded-md border border-border p-3">
          <label htmlFor={`hasil-${booking.id}`} className="text-sm font-medium">Catatan kesimpulan & langkah tindak lanjut untuk pebisnis</label>
          <Textarea
            id={`hasil-${booking.id}`}
            rows={3}
            maxLength={1500}
            value={summaryNote}
            onChange={(e) => setSummaryNote(e.target.value)}
            placeholder="Tulis ringkasan masalah utama dan minimal 2–3 langkah praktis yang disepakati (minimal 20 karakter bila belum ada obrolan chat)."
          />
          <p className="text-xs text-muted">Setelah ditandai selesai, dana masuk masa konfirmasi pelanggan 24 jam sebelum siap dicairkan.</p>
          <div className="flex gap-2">
            <Button size="sm" loading={busy} onClick={() => run({ action: "complete", ...(summaryNote.trim() ? { summaryNote: summaryNote.trim() } : {}) })}>
              Kirim Hasil & Tandai Selesai
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Batal</Button>
          </div>
        </div>
      ) : null}

      {mode === "reject" || mode === "cancel" ? (
        <div className="w-full space-y-2 rounded-md border border-border p-3">
          <label htmlFor={`alasan-${booking.id}`} className="text-sm font-medium">Alasan {mode === "reject" ? "penolakan" : "pembatalan"} (dikirim ke pemesan)</label>
          <Input id={`alasan-${booking.id}`} value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} />
          <p className="text-xs text-muted">
            {mode === "reject" || booking.status === "menunggu_pembayaran"
              ? "Pemesan belum membayar, jadi tidak perlu pengembalian dana."
              : "Dana pemesan dikembalikan penuh (simulasi)."}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="destructive" loading={busy} onClick={() => run({ action: mode, reason })}>{mode === "reject" ? "Tolak sesi" : "Batalkan sesi"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Batal</Button>
          </div>
        </div>
      ) : null}
      {error ? <div className="w-full"><Alert tone="error" title={error} /></div> : null}
    </>
  );
}

// Permintaan sesi yang sudah dibayar pemesan. Admin membukanya untuk profil contoh lewat operatorFor.
export function ConsultantBookings({ operatorFor }: { operatorFor?: string }) {
  const query = operatorFor ? `?consultantId=${encodeURIComponent(operatorFor)}` : "";
  const { data, error, reload } = useApi<{ bookings: BookingView[] }>(`/api/portal/bookings${query}`, 20000);
  const bookings = data?.bookings ?? null;
  const load = reload;
  if (error && !bookings) return <Alert tone="error" title={error} />;
  if (!bookings) return <p role="status" className="text-sm text-muted">Memuat permintaan...</p>;
  if (bookings.length === 0) return <EmptyState title="Belum ada permintaan sesi" description="Permintaan muncul di sini saat klien mengirim janji. Setelah kamu setujui, klien diberi waktu 1 jam untuk membayar." />;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {bookings.map((booking) => (
        <li key={booking.id} className="flex">
          <div className="w-full"><BookingSummary forConsultant booking={booking} actions={<Actions booking={booking} onDone={() => { void load(); }} />} /></div>
        </li>
      ))}
    </ul>
  );
}

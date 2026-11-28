"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarCheck } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { LoginPrompt } from "@/features/platform/require-auth";
import { upcomingSlots, type SlotRef } from "@/features/sinara/booking";
import type { CategoryId } from "@/features/sinara/categories";
import { CHANNEL_LABEL, formatRupiah, SESSION_DURATION_MINUTES, type Channel, type Consultant } from "@/features/sinara/consultants";
import type { BookingView } from "@/server/platform/bookings";
import { cn } from "@/lib/cn";

export function BookingPanel({ consultant, categoryId = null }: { consultant: Consultant; categoryId?: CategoryId | null }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [taken, setTaken] = useState<SlotRef[] | null>(null);
  const [slot, setSlot] = useState("");
  const [nameInput, setNameInput] = useState<string | null>(null);
  const name = nameInput ?? user?.name ?? "";
  const [channel, setChannel] = useState<Channel>("chat");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ taken: { date: string; time: string }[] }>(`/api/consultants/${consultant.id}/availability`)
      .then((data) => { if (active) setTaken(data.taken.map((item) => ({ consultantId: consultant.id, date: item.date, time: item.time, status: "menunggu" as const }))); })
      .catch(() => { if (active) setTaken([]); });
    return () => { active = false; };
  }, [consultant.id]);

  const days = taken ? upcomingSlots(consultant, taken) : [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const [date = "", time = ""] = slot.split("|");
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ booking: BookingView }>("/api/bookings", { method: "POST", body: { consultantId: consultant.id, categoryId, contactName: name, topic, channel, date, time } });
      router.push(data.booking.invoice ? `/invoice/${data.booking.invoice.id}` : "/janji");
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" id="janji" aria-labelledby="janji-title" className="space-y-5 scroll-mt-32">
      <div className="space-y-1">
        <h2 id="janji-title" className="font-serif text-xl font-semibold">Buat Janji dengan {consultant.name.replace(/,.*$/, "")}</h2>
        <p className="text-sm text-muted">
          Tarif {formatRupiah(consultant.priceIdr)} per sesi ({SESSION_DURATION_MINUTES} menit, harga penuh{consultant.real ? "" : ", tarif contoh"}). <strong>Konsultan menyetujui permintaanmu terlebih dahulu</strong>, baru tagihan muncul dengan batas bayar 1 jam. Setelah dibayar, Ruang Chat langsung terbuka dan dana <strong>ditahan aman oleh Konsulara</strong> sampai sesi selesai. Pembayaran masih <strong>simulasi</strong>.
        </p>
      </div>

      {consultant.acceptingClients === false ? (
        <Alert tone="warning" title="Konsultan sedang menutup sementara penerimaan klien baru">
          {consultant.pauseNote || "Silakan periksa kembali beberapa hari lagi atau pilih konsultan terverifikasi lainnya."}
        </Alert>
      ) : loading ? <p role="status" className="text-sm text-muted">Memeriksa sesi masuk...</p> : !user ? (
        <LoginPrompt next={`/konsultan/${consultant.id}`} message="Masuk atau daftar dulu agar janjimu tersimpan dan konsultan dapat menghubungimu." />
      ) : user.role === "admin" ? (
        <Alert tone="info" title="Akun admin tidak dapat memesan sesi">Gunakan akun pebisnis untuk memesan. Admin menangani sesi profil contoh dari Dashboard Admin.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">1. Pilih jadwal</legend>
            {!taken ? (
              <p role="status" className="text-sm text-muted">Memuat jadwal...</p>
            ) : days.length === 0 ? (
              <p className="text-sm text-muted">Tidak ada slot kosong dalam 7 hari ke depan.</p>
            ) : (
              <div className="space-y-3">
                {days.map((day) => (
                  <div key={day.date} className="space-y-1.5">
                    <p className="text-sm font-medium">{day.label}</p>
                    <ul className="flex flex-wrap gap-2">
                      {day.slots.map((time) => {
                        const value = `${day.date}|${time}`;
                        const active = slot === value;
                        return (
                          <li key={value}>
                            <label className={cn("inline-flex min-h-9 cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus", active ? "border-brand bg-brand text-brand-foreground" : "border-border-strong hover:bg-surface-muted")}>
                              <input type="radio" name="slot" value={value} checked={active} onChange={() => setSlot(value)} className="sr-only" />
                              {time}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">2. Cara konsultasi</legend>
            <div className="flex flex-wrap gap-4">
              {(Object.keys(CHANNEL_LABEL) as Channel[]).filter((value) => value !== "tatap-muka" || consultant.inPerson).map((value) => (
                <label key={value} className="inline-flex items-center gap-2 text-sm">
                  <input type="radio" name="channel" value={value} checked={channel === value} onChange={() => setChannel(value)} className="size-4 accent-[var(--color-brand)]" />
                  {CHANNEL_LABEL[value]}
                </label>
              ))}
            </div>
            {channel === "chat" ? <p className="text-xs text-muted">Sesi chat berlangsung di Ruang Chat Konsulara setelah konsultan mengonfirmasi.</p> : null}
            {channel === "tatap-muka" ? <p className="text-xs text-muted">Bertemu langsung di {consultant.city}. Lokasi dikonfirmasi konsultan lewat Ruang Chat setelah janji diterima.</p> : null}
            {channel === "video" || channel === "telepon" ? <p className="text-xs text-muted">Konsultan mengirim tautan atau nomor kontak lewat Ruang Chat setelah janji diterima.</p> : null}
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="nama-kontak" className="text-sm font-semibold">3. Namamu</label>
            <Input id="nama-kontak" value={name} maxLength={60} onChange={(event) => setNameInput(event.target.value)} autoComplete="name" />
          </div>
          <div className="space-y-2">
            <label htmlFor="topik" className="text-sm font-semibold">4. Ceritakan masalahmu</label>
            {consultant.intakePrompt ? (
              <p className="rounded-md border border-brand/25 bg-brand-soft/60 px-3 py-2 text-xs text-brand-strong">
                <strong>Catatan dari konsultan:</strong> {consultant.intakePrompt}
              </p>
            ) : null}
            <Textarea id="topik" value={topic} maxLength={600} rows={4} onChange={(event) => setTopic(event.target.value)} placeholder="Ringkas saja: apa yang terjadi, sudah berapa lama, dan apa yang sudah dicoba." />
            <p className="text-xs text-muted">{topic.length}/600 karakter. Jangan menulis data pribadi atau rahasia usaha.</p>
          </div>

          {error ? <Alert tone="error" title={error} /> : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" loading={busy} disabled={!taken}><CalendarCheck aria-hidden className="size-4" /> Kirim Permintaan Janji</Button>
            <Link href="/cek-masalah" className={buttonVariants({ variant: "ghost", size: "lg" })}>Belum yakin? Cek masalah dulu</Link>
          </div>
        </form>
      )}
    </Card>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ShoppingBag } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { LoginPrompt } from "@/features/platform/require-auth";
import { formatRupiah } from "@/features/sinara/consultants";
import type { ServiceItem } from "@/features/sinara/services";
import type { OrderView } from "@/server/platform/orders";

export function OrderPanel({ service }: { service: ServiceItem }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [nameInput, setNameInput] = useState<string | null>(null);
  const name = nameInput ?? user?.name ?? "";
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ order: OrderView }>("/api/orders", { method: "POST", body: { serviceId: service.id, contactName: name, notes } });
      router.push(`/invoice/${data.order.invoice?.id}`);
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" id="pesan" aria-labelledby="pesan-judul" className="scroll-mt-32 space-y-4">
      <div className="space-y-1">
        <h2 id="pesan-judul" className="font-serif text-xl font-semibold">Pesan jasa ini</h2>
        <p className="text-sm text-muted">Tarif {formatRupiah(service.priceIdr)}. Pembayaran masih <strong>simulasi</strong>, tidak ada uang sungguhan yang berpindah. {service.consultant?.real ? "Pesanan ditangani konsultan penyedia jasa." : "Jasa ini milik profil contoh, sehingga pesanan ditangani operator Konsulara."}</p>
      </div>
      {loading ? <p role="status" className="text-sm text-muted">Memeriksa sesi masuk...</p> : !user ? (
        <LoginPrompt next={`/jasa/${service.id}`} message="Masuk atau daftar dulu untuk memesan jasa ini." />
      ) : user.role === "admin" ? (
        <Alert tone="info" title="Akun admin tidak dapat memesan jasa">Gunakan akun pebisnis untuk memesan.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="pesan-nama" className="text-sm font-medium">Namamu</label>
            <Input id="pesan-nama" value={name} maxLength={60} autoComplete="name" onChange={(event) => setNameInput(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pesan-catatan" className="text-sm font-medium">Ceritakan kebutuhanmu</label>
            <Textarea id="pesan-catatan" rows={4} value={notes} maxLength={600} onChange={(event) => setNotes(event.target.value)} placeholder="Ringkas saja: usaha apa, kondisi sekarang, dan hasil yang kamu harapkan." />
            <p className="text-xs text-muted">{notes.length}/600 karakter. Jangan menulis data pribadi atau rahasia usaha.</p>
          </div>
          {error ? <Alert tone="error" title={error} /> : null}
          <Button type="submit" size="lg" loading={busy}><ShoppingBag aria-hidden className="size-4" /> Pesan dan Lanjut Bayar</Button>
        </form>
      )}
    </Card>
  );
}

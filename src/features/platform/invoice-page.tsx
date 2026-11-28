"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, errorText } from "@/features/platform/api-client";
import { formatDateTime, INVOICE_STATUS_LABEL } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { formatRupiah } from "@/features/sinara/consultants";
import type { InvoiceView } from "@/server/platform/invoices";
import type { PaymentInstructions, PaymentMethod } from "@/server/platform/payments";
import { cn } from "@/lib/cn";

const METHODS: { value: PaymentMethod; label: string; hint: string }[] = [
  { value: "qris", label: "QRIS", hint: "Pindai kode dari aplikasi bank atau e-wallet." },
  { value: "transfer", label: "Transfer bank (virtual account)", hint: "Transfer ke nomor virtual account." },
  { value: "ewallet", label: "E-wallet", hint: "Bayar lewat aplikasi e-wallet." },
];

const TONE: Record<string, BadgeTone> = { belum_dibayar: "warning", dibayar: "success", kedaluwarsa: "neutral", dikembalikan: "info", dibatalkan: "neutral" };

export function InvoicePage({ id }: { id: string }) {
  const { data, error: loadError, reload, setData } = useApi<{ invoice: InvoiceView }>(`/api/invoices/${id}`);
  const invoice = data?.invoice ?? null;
  const [failure, setFailure] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("qris");
  const [instructions, setInstructions] = useState<PaymentInstructions | null>(null);
  const [busy, setBusy] = useState<"pay" | "paid" | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const error = failure ?? loadError;
  const remaining = now !== null && invoice ? Math.max(0, Math.ceil((new Date(invoice.expiresAt).getTime() - now) / 60000)) : null;

  const unpaid = invoice?.status === "belum_dibayar";
  useEffect(() => {
    if (!unpaid) return;
    const timer = window.setInterval(() => setNow(Date.now()), 20000);
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    return () => { window.clearInterval(timer); window.clearTimeout(first); };
  }, [unpaid]);

  async function startPayment() {
    setBusy("pay");
    setFailure(null);
    try {
      const result = await api<{ invoice: InvoiceView; instructions: PaymentInstructions }>(`/api/invoices/${id}/pay`, { method: "POST", body: { method } });
      setData({ invoice: result.invoice });
      setInstructions(result.instructions);
    } catch (e) {
      setFailure(errorText(e));
      reload();
    } finally {
      setBusy(null);
    }
  }

  async function confirmPaid() {
    setBusy("paid");
    setFailure(null);
    try {
      const result = await api<{ invoice: InvoiceView }>(`/api/invoices/${id}/simulate-paid`, { method: "POST", body: {} });
      setData({ invoice: result.invoice });
      setInstructions(null);
    } catch (e) {
      setFailure(errorText(e));
      reload();
    } finally {
      setBusy(null);
    }
  }

  if (!invoice) return error ? <Alert tone="error" title={error} /> : <p role="status" className="text-sm text-muted">Memuat invoice...</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Card as="section" aria-labelledby="invoice-judul" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 id="invoice-judul" className="font-serif text-2xl font-semibold">Invoice {invoice.number}</h1>
            <p className="text-sm text-muted">Dibuat {formatDateTime(invoice.createdAt)}</p>
          </div>
          <Badge tone={TONE[invoice.status] ?? "neutral"}>{INVOICE_STATUS_LABEL[invoice.status] ?? invoice.status}</Badge>
        </div>
        <p className="text-sm">{invoice.description}</p>
        <p className="font-serif text-3xl font-semibold">{formatRupiah(invoice.amountIdr)}</p>
        {invoice.status === "belum_dibayar" ? (
          <p className="text-sm text-muted">Bayar sebelum {formatDateTime(invoice.expiresAt)}{remaining !== null ? ` (sisa sekitar ${remaining} menit)` : ""}. Setelah itu pemesanan kedaluwarsa{invoice.kind === "product" ? "." : " dan jadwal dilepas."}</p>
        ) : null}
        {invoice.status === "dibayar" && invoice.paidAt ? <p className="text-sm text-muted">Dibayar {formatDateTime(invoice.paidAt)} lewat {invoice.methodLabel ?? "metode simulasi"}.</p> : null}
        {invoice.status === "dikembalikan" && invoice.refundedAt ? <p className="text-sm text-muted">Dikembalikan {formatDateTime(invoice.refundedAt)}. Pengembalian ini hanya catatan simulasi.</p> : null}
        <div className="pt-1">
          <a href={`/api/invoices/${invoice.id}/pdf`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            <Download aria-hidden className="size-4" /> Unduh Kuitansi PDF
          </a>
        </div>
      </Card>

      {invoice.simulated ? (
        <Alert tone="warning" title="Pembayaran di Konsulara masih simulasi">
          Mode bawaan lokal memakai simulasi sehingga kode QRIS, virtual account, dan e-wallet di bawah tidak memotong uang asli. Untuk mengaktifkan pembayaran nyata, atur <code>PAYMENT_MODE=midtrans</code> dan <code>MIDTRANS_SERVER_KEY</code> di <code>.env.local</code>.
        </Alert>
      ) : (
        <Alert tone="info" title="Pembayaran terhubung ke penyedia resmi">
          Tagihan ini diproses melalui penyedia pembayaran eksternal. Status otomatis berubah menjadi lunas setelah pemberitahuan pembayaran diterima server.
        </Alert>
      )}

      {error ? <Alert tone="error" title={error} /> : null}

      {invoice.status === "belum_dibayar" ? (
        <Card as="section" aria-labelledby="metode" className="space-y-4">
          <h2 id="metode" className="font-semibold">Pilih metode pembayaran</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {METHODS.map((item) => (
              <label key={item.value} className={cn("cursor-pointer rounded-lg border p-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus", method === item.value ? "border-brand bg-brand-soft" : "border-border-strong hover:bg-surface-muted")}>
                <input type="radio" name="metode" value={item.value} checked={method === item.value} onChange={() => setMethod(item.value)} className="sr-only" />
                <span className="block font-semibold">{item.label}</span>
                <span className="text-muted">{item.hint}</span>
              </label>
            ))}
          </div>
          {!instructions ? <Button loading={busy === "pay"} onClick={startPayment}>Lanjut dengan {METHODS.find((item) => item.value === method)?.label}</Button> : null}
          {instructions ? (
            <div className="space-y-3 rounded-lg border border-dashed border-border-strong p-4">
              <p className="text-sm font-semibold">{instructions.simulated ? "Instruksi pembayaran (SIMULASI)" : "Instruksi pembayaran"}</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {instructions.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <div className="flex flex-wrap gap-2">
                {instructions.simulated ? (
                  <Button loading={busy === "paid"} onClick={confirmPaid}>Tandai sudah dibayar (simulasi)</Button>
                ) : instructions.paymentUrl ? (
                  <a href={instructions.paymentUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({})}>
                    Bayar via Midtrans
                  </a>
                ) : null}
                <Button variant="ghost" onClick={() => setInstructions(null)}>Ganti metode</Button>
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {invoice.status === "dibayar" && invoice.kind === "product" ? (
        <Alert tone="success" title="Pembayaran tercatat. Pesananmu diproses.">
          Produk digital bisa langsung diunduh di Janji Saya, bagian Pesanan produk. Barang fisik dikemas lalu dikirim, dan statusnya terlihat di halaman yang sama.
        </Alert>
      ) : invoice.status === "dibayar" && invoice.kind === "subscription" ? (
        <Alert tone="success" title="Konsulara Plus aktif selama 30 hari!">
          Langgananmu sudah aktif. Diskon otomatis 10% di Toko Konsulara dan manfaat keanggotaan kini langsung berlaku pada akunmu.
        </Alert>
      ) : invoice.status === "dibayar" && invoice.kind === "booking" ? (
        <Alert tone="success" title="Pembayaran tercatat. Sesi terkonfirmasi & Ruang Chat terbuka.">
          Konsultan sudah menyetujui janjimu dan pembayaran telah diterima. Kamu bisa langsung membuka Ruang Chat dari halaman Janji Saya.
        </Alert>
      ) : invoice.status === "dibayar" ? (
        <Alert tone="success" title="Pembayaran tercatat. Menunggu konfirmasi konsultan.">
          Kamu mendapat notifikasi begitu konsultan menanggapi pesanan jasamu di Janji Saya.
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Link
          href={invoice.kind === "subscription" ? "/langganan" : "/janji"}
          className={buttonVariants({ variant: invoice.status === "belum_dibayar" ? "secondary" : "primary" })}
        >
          {invoice.kind === "product" ? "Ke Pesanan Saya" : invoice.kind === "subscription" ? "Ke Halaman Langganan" : "Ke Janji Saya"}
        </Link>
        {invoice.kind === "product"
          ? <Link href="/toko" className={buttonVariants({ variant: "ghost" })}>Belanja lagi</Link>
          : <Link href="/konsultan" className={buttonVariants({ variant: "ghost" })}>Cari konsultan lain</Link>}
      </div>
    </div>
  );
}

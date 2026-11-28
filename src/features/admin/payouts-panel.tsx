"use client";

import { useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { AdminActionDialog } from "@/features/admin/action-dialog";
import { api, errorText } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { formatRupiah } from "@/features/sinara/consultants";
import type { AdminPayoutView, AutoPayoutBatchResult, PayoutStatus } from "@/server/platform/escrow";

const TONE: Record<PayoutStatus, BadgeTone> = {
  diproses: "warning",
  terkirim: "success",
  ditolak: "danger",
};

const LABEL: Record<PayoutStatus, string> = {
  diproses: "Menunggu pemeriksaan Admin",
  terkirim: "Sudah dicairkan",
  ditolak: "Ditolak (dikembalikan ke saldo)",
};

export function PayoutsPanel() {
  const { data, error, reload } = useApi<{ payouts: AdminPayoutView[] }>("/api/admin/payouts");
  const [filter, setFilter] = useState<"all" | PayoutStatus>("all");
  const [approving, setApproving] = useState<AdminPayoutView | null>(null);
  const [rejecting, setRejecting] = useState<AdminPayoutView | null>(null);
  const [transferRef, setTransferRef] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchNotice, setBatchNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const list = data?.payouts.filter((item) => filter === "all" || item.status === filter);

  async function runAutoPayoutBatch() {
    setBatchBusy(true);
    setBatchNotice(null);
    try {
      const res = await api<{ batch: AutoPayoutBatchResult }>("/api/admin/payouts", { method: "POST" });
      const { processed, totalIdr, skipped } = res.batch;
      const summary = processed > 0
        ? `Berhasil mencairkan otomatis ${processed} konsultan dengan total ${formatRupiah(totalIdr)} (mode simulasi).`
        : "Tidak ada saldo siap cair baru yang memenuhi syarat pencairan otomatis.";
      const skipNote = skipped.length > 0 ? ` ${skipped.length} dilewati karena rekening bermasalah atau pencairan otomatis dimatikan.` : "";
      setBatchNotice({ tone: "success", text: `${summary}${skipNote}` });
      reload();
    } catch (failure) {
      setBatchNotice({ tone: "error", text: errorText(failure) });
    } finally {
      setBatchBusy(false);
    }
  }

  async function submitApprove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!approving) return;
    setBusy(true);
    setModalError(null);
    try {
      await api(`/api/admin/payouts/${approving.id}`, {
        method: "POST",
        body: {
          action: "approve",
          transferReference: transferRef.trim(),
          ...(note.trim() ? { reason: note.trim() } : {}),
        },
      });
      setApproving(null);
      setTransferRef("");
      setNote("");
      reload();
    } catch (failure) {
      setModalError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Alert tone="info" title="Pencairan otomatis & pemeriksaan kasus khusus oleh Admin">
        Pencairan rutin diproses otomatis ke rekening terdaftar (mode simulasi sampai penyedia pembayaran produksi dihubungkan). Admin hanya perlu memeriksa pencairan manual, rekening bermasalah, atau sengketa. Jika ditolak, dana otomatis kembali ke Saldo Siap Dicairkan konsultan.
      </Alert>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block max-w-xs space-y-1.5 text-sm">
          <span>Filter status pencairan</span>
          <Select
            value={filter}
            onChange={(event) => setFilter(event.target.value as "all" | PayoutStatus)}
            options={[
              { value: "all", label: "Semua status" },
              { value: "diproses", label: "Menunggu pemeriksaan Admin" },
              { value: "terkirim", label: "Sudah dicairkan" },
              { value: "ditolak", label: "Ditolak" },
            ]}
          />
        </label>
        <Button type="button" loading={batchBusy} onClick={runAutoPayoutBatch}>
          Proses Pencairan Otomatis Sekarang
        </Button>
      </div>
      {batchNotice ? <Alert tone={batchNotice.tone === "error" ? "error" : "success"} title={batchNotice.text} /> : null}
      {error ? <Alert tone="error" title={error} /> : null}
      {!list ? (
        <p role="status" className="text-sm text-muted">Memuat permintaan pencairan...</p>
      ) : list.length === 0 ? (
        <EmptyState title="Belum ada permintaan pencairan" description="Permintaan penarikan saldo dari konsultan terverifikasi akan tampil di sini." />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {list.map((item) => (
            <li key={item.id}>
              <Card className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{item.consultantName}</h3>
                    <p className="font-serif text-2xl font-bold text-brand">{formatRupiah(item.amountIdr)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={item.payoutMode === "otomatis" ? "info" : "neutral"}>
                      {item.payoutMode === "otomatis" ? "Otomatis" : "Manual"}
                    </Badge>
                    <Badge tone={TONE[item.status]}>{LABEL[item.status]}</Badge>
                  </div>
                </div>
                <div className="space-y-1 rounded-md bg-surface-muted p-3 text-xs">
                  <p>Rekening tujuan: <strong>{item.bankName} — {item.bankAccountNumber}</strong> a.n. <strong>{item.bankAccountHolder}</strong></p>
                  <p className="text-muted">Nama KTP: <strong>{item.legalName || "-"}</strong> · NIK: <strong>{item.identityNumberMasked || "-"}</strong></p>
                  <p className="text-muted">Referensi: <strong>{item.reference}</strong> · Diajukan {formatDateTime(item.createdAt)}</p>
                  {item.processedAt ? <p className="text-muted">Diproses: {formatDateTime(item.processedAt)}</p> : null}
                  {item.adminNote ? <p className="text-muted">Catatan Admin: {item.adminNote}</p> : null}
                </div>
                {item.status === "diproses" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setApproving(item);
                        setTransferRef(`TRF-${item.bankName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`);
                        setNote("");
                        setModalError(null);
                      }}
                    >
                      Konfirmasi sudah ditransfer
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setRejecting(item)}>
                      Tolak & kembalikan ke saldo
                    </Button>
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {approving ? (
        <Modal
          open
          title={`Konfirmasi transfer: ${approving.consultantName}`}
          onClose={() => { if (!busy) setApproving(null); }}
        >
          <form className="space-y-4" onSubmit={submitApprove}>
            <p className="text-sm text-muted">
              Pastikan dana sebesar {formatRupiah(approving.amountIdr)} sudah ditransfer ke {approving.bankName} ({approving.bankAccountNumber} a.n. {approving.bankAccountHolder}).
            </p>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Nomor bukti / referensi transfer bank</span>
              <Input
                value={transferRef}
                maxLength={60}
                required
                placeholder="Contoh: TRF-BCA-20261123-001"
                onChange={(event) => setTransferRef(event.target.value)}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Catatan tambahan (opsional)</span>
              <Input
                value={note}
                maxLength={200}
                placeholder="Contoh: Ditransfer via rekening operasional Konsulara"
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            {modalError ? <Alert tone="error" title={modalError} /> : null}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" disabled={busy} onClick={() => setApproving(null)}>Batal</Button>
              <Button type="submit" loading={busy} disabled={transferRef.trim().length < 3}>Simpan bukti transfer</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {rejecting ? (
        <AdminActionDialog
          title={`Tolak pencairan: ${rejecting.consultantName}`}
          description="Dana tidak hilang dan akan dikembalikan utuh ke Saldo Siap Cair konsultan agar ia dapat memperbaiki data rekening."
          actionLabel="Tolak & kembalikan saldo"
          destructive
          onClose={() => setRejecting(null)}
          onConfirm={async ({ reason }) => {
            await api(`/api/admin/payouts/${rejecting.id}`, { method: "POST", body: { action: "reject", reason } });
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

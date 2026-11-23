import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PublicConsultantList } from "@/features/sinara/public-consultants";
import { LEVEL_LABEL, type Diagnosis, type Level } from "@/features/sinara/diagnosis";

const URGENCY_TONE: Record<Level, BadgeTone> = { rendah: "success", sedang: "warning", tinggi: "danger" };

export function DiagnosisCard({ diagnosis }: { diagnosis: Diagnosis }) {
  const primary = diagnosis.primary;
  if (!primary) return null;
  const Icon = primary.category.icon;
  return (
    <section aria-label={`Hasil diagnosa: ${primary.category.name}`} className="space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand-strong"><Icon aria-hidden className="size-5" /></span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-semibold tracking-widest text-brand-strong">KEMUNGKINAN MASALAH UTAMA</p>
            <h3 className="font-serif text-xl font-semibold">{primary.category.name}</h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="info">Keyakinan {LEVEL_LABEL[diagnosis.confidence].toLowerCase()}</Badge>
            <Badge tone={URGENCY_TONE[diagnosis.urgency]}>Urgensi {LEVEL_LABEL[diagnosis.urgency].toLowerCase()}</Badge>
          </div>
        </div>
        <p className="text-sm leading-relaxed">{diagnosis.summary}</p>
        {diagnosis.urgencyReasons.length > 0 ? (
          <Alert tone={diagnosis.urgency === "tinggi" ? "error" : "warning"} title="Perlu perhatian segera">
            <ul className="list-inside list-disc space-y-1">
              {diagnosis.urgencyReasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </Alert>
        ) : null}
        {diagnosis.nextSteps.length > 0 ? (
          <div className="space-y-2 rounded-lg bg-brand-soft p-4">
            <h4 className="text-sm font-semibold">Solusi yang bisa langsung dicoba</h4>
            <ol className="list-inside list-decimal space-y-1.5 text-sm">
              {diagnosis.nextSteps.map((item) => <li key={item}>{item}</li>)}
            </ol>
          </div>
        ) : null}
        {diagnosis.causes.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Kemungkinan penyebab</h4>
            <ul className="list-inside list-disc space-y-1.5 text-sm text-muted">
              {diagnosis.causes.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        ) : null}
        {diagnosis.others.length > 0 ? (
          <p className="text-xs text-muted">Bidang lain yang mungkin terkait: {diagnosis.others.map((item) => item.category.name).join(", ")}.</p>
        ) : null}
        <p className="text-xs text-muted">
          {diagnosis.source === "copilot" || diagnosis.source === "gemini"
            ? `Hasil ini disusun oleh model AI lewat ${diagnosis.source === "gemini" ? "Gemini" : "Copilot SDK"}. Tinjau sebagai hipotesis, bukan penilaian profesional. Konsultan akan menilai kondisi usahamu secara langsung.`
            : "Hasil ini diperoleh dari pencocokan kata kunci (MOCK), bukan penilaian profesional. Konsultan akan menilai kondisi usahamu secara langsung."}
        </p>
      </Card>

      <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h3 className="font-semibold">Konsultan yang disarankan Agen Pengarah</h3>
            <Link href={`/konsultan?bidang=${primary.category.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Lihat semua {primary.category.consultantTitle}</Link>
          </div>
          <PublicConsultantList category={primary.category.id} others={diagnosis.others.map((item) => item.category.id)} compact />
        </div>
    </section>
  );
}

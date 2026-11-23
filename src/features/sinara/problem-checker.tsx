"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { MessageCircle, Search } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { QUICK_COMPLAINTS } from "@/features/sinara/categories";
import { DiagnosisCard } from "@/features/sinara/diagnosis-card";
import {
  DURATION_LABEL, STAGE_LABEL, TREND_LABEL, diagnose,
  type Diagnosis, type Duration, type Stage, type Trend,
} from "@/features/sinara/diagnosis";
import { cn } from "@/lib/cn";

const MAX_TEXT = 1000;

function options<T extends string>(labels: Record<T, string>, placeholder: string) {
  return [{ value: "", label: placeholder }, ...(Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))];
}

export function ProblemChecker({ initialText = "" }: { initialText?: string }) {
  const [text, setText] = useState(initialText.slice(0, MAX_TEXT));
  const [selected, setSelected] = useState<string[]>([]);
  const [stage, setStage] = useState<Stage | "">("");
  const [trend, setTrend] = useState<Trend | "">("");
  const [duration, setDuration] = useState<Duration | "">("");
  const [result, setResult] = useState<{ diagnosis: Diagnosis; story: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() && selected.length === 0) {
      setResult(null);
      setError("Ceritakan masalahmu atau pilih minimal satu keluhan.");
      return;
    }
    setError(null);
    const diagnosis = diagnose({
      text,
      complaintIds: selected,
      facts: { stage: stage || undefined, trend: trend || undefined, duration: duration || undefined },
    });
    const labels = QUICK_COMPLAINTS.filter((item) => selected.includes(item.id)).map((item) => item.label);
    setResult({ diagnosis, story: [text.trim(), ...labels].filter(Boolean).join(". ") });
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function reset() {
    setText(""); setSelected([]); setStage(""); setTrend(""); setDuration(""); setResult(null); setError(null);
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-6" noValidate>
        <Card className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="cerita" className="text-sm font-semibold">1. Ceritakan masalah bisnismu</label>
            <Textarea
              id="cerita"
              value={text}
              maxLength={MAX_TEXT}
              rows={5}
              onChange={(event) => setText(event.target.value)}
              placeholder="Contoh: Omzet warung saya turun sejak tiga bulan lalu, pelanggan makin sepi dan stok sering menumpuk."
              aria-describedby="cerita-hint"
            />
            <p id="cerita-hint" className="text-xs text-muted">{text.length}/{MAX_TEXT} karakter. Jangan menulis data pribadi atau rahasia usaha.</p>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">2. Atau pilih keluhan yang kamu alami</legend>
            <ul className="flex flex-wrap gap-2">
              {QUICK_COMPLAINTS.map((item) => {
                const active = selected.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggle(item.id)}
                      className={cn(
                        "min-h-9 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                        active ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-surface hover:bg-surface-muted",
                      )}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">3. Konteks usaha (opsional, membantu menilai urgensi)</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm">
                <span className="text-muted">Tahap usaha</span>
                <Select value={stage} onChange={(event) => setStage(event.target.value as Stage | "")} options={options(STAGE_LABEL, "Pilih tahap")} />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-muted">Tren penjualan</span>
                <Select value={trend} onChange={(event) => setTrend(event.target.value as Trend | "")} options={options(TREND_LABEL, "Pilih tren")} />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-muted">Lama masalah</span>
                <Select value={duration} onChange={(event) => setDuration(event.target.value as Duration | "")} options={options(DURATION_LABEL, "Pilih lama")} />
              </label>
            </div>
          </fieldset>

          {error ? <Alert tone="error" title={error} /> : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg"><Search aria-hidden className="size-4" /> Cek Masalah</Button>
            <Button type="button" variant="ghost" size="lg" onClick={reset}>Ulangi</Button>
          </div>
        </Card>
      </form>

      <div ref={resultRef} tabIndex={-1} aria-live="polite" className="space-y-4 focus:outline-none">
        {result ? (
          result.diagnosis.primary ? (
            <>
              <h2 className="font-serif text-2xl font-semibold">Hasil Cek Masalah</h2>
              <DiagnosisCard diagnosis={result.diagnosis} />
              <Card className="flex flex-wrap items-center justify-between gap-3 bg-brand-soft">
                <p className="text-sm">Masih ragu? Lanjutkan dengan Agen Chat untuk pertanyaan lanjutan sebelum memilih konsultan.</p>
                <Link href={`/chat?q=${encodeURIComponent(result.story.slice(0, 300))}`} className={buttonVariants({ variant: "secondary" })}>
                  <MessageCircle aria-hidden className="size-4" /> Lanjut ke Chat
                </Link>
              </Card>
            </>
          ) : (
            <Alert tone="warning" title="Belum cukup informasi">{result.diagnosis.summary}</Alert>
          )
        ) : null}
      </div>
    </div>
  );
}

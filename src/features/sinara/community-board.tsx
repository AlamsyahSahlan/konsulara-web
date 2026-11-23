"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { MessageSquarePlus, MessagesSquare } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { LoginPrompt } from "@/features/platform/require-auth";
import { formatPublished } from "@/features/sinara/articles";
import { CATEGORIES, findCategory, type CategoryId } from "@/features/sinara/categories";
import { SAFETY_MESSAGE } from "@/features/sinara/chat-engine";
import { useCommunityData } from "@/features/sinara/community-data";
import type { QuestionDto } from "@/server/platform/community";
import { cn } from "@/lib/cn";

export function CommunityBoard({ initialCategory = "all" }: { initialCategory?: CategoryId | "all" }) {
  const { user } = useAuth();
  const { questions: all, error: loadError, reload } = useCommunityData();
  const [category, setCategory] = useState<CategoryId | "all">(initialCategory);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", askedBy: "", category: "keuangan" as CategoryId });
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const [posted, setPosted] = useState<{ id: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const questions = (all ?? [])
    .filter((question) => category === "all" || question.category === category)
    .filter((question) => {
      const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const text = `${question.title} ${question.body}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ question: QuestionDto }>("/api/community/questions", { method: "POST", body: { ...form, askedBy: form.askedBy || user?.name || "" } });
      setCrisis(false); setError(null); setPosted({ id: data.question.id });
      setForm((current) => ({ ...current, title: "", body: "" }));
      void reload();
    } catch (failure) {
      const text = errorText(failure);
      setCrisis(text === "crisis");
      setError(text === "crisis" ? null : text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Alert tone="info" title="Komunitas tanya-jawab">
        Pertanyaan bertanda &quot;Contoh&quot; adalah data demo. Pertanyaan yang kamu ajukan tersimpan di server dan dapat dijawab oleh konsultan terverifikasi di bidangnya. Jawaban bersifat umum, bukan nasihat profesional.
      </Alert>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-serif text-xl font-semibold">Punya pertanyaan?</h2>
            <p className="text-sm text-muted">Tanyakan hal umum tentang usahamu. Pertanyaan tampil publik, jadi jangan tulis data pribadi atau rahasia usaha.</p>
          </div>
          <Button variant={open ? "secondary" : "primary"} aria-expanded={open} aria-controls="form-tanya" onClick={() => { setOpen((value) => !value); setPosted(null); }}>
            <MessageSquarePlus aria-hidden className="size-4" /> {open ? "Tutup formulir" : "Ajukan pertanyaan"}
          </Button>
        </div>
        {open && !user ? <LoginPrompt next="/komunitas" message="Masuk atau daftar dulu untuk mengajukan pertanyaan." /> : null}
        {open && user ? (
          <form id="form-tanya" onSubmit={submit} className="space-y-4 border-t border-border pt-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="tanya-judul" className="text-sm font-medium">Judul pertanyaan</label>
              <Input id="tanya-judul" value={form.title} maxLength={120} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Contoh: Bagaimana cara menentukan harga jual produk baru?" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tanya-isi" className="text-sm font-medium">Ceritakan lebih rinci</label>
              <Textarea id="tanya-isi" rows={4} value={form.body} maxLength={800} onChange={(event) => setForm({ ...form, body: event.target.value })} />
              <p className="text-xs text-muted">{form.body.length}/800 karakter.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="tanya-bidang" className="text-sm font-medium">Bidang</label>
                <Select id="tanya-bidang" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as CategoryId })} options={CATEGORIES.map((item) => ({ value: item.id, label: item.name }))} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tanya-nama" className="text-sm font-medium">Nama tampilan</label>
                <Input id="tanya-nama" value={form.askedBy} maxLength={40} onChange={(event) => setForm({ ...form, askedBy: event.target.value })} placeholder={`Boleh samaran, kosong = ${user.name}`} />
              </div>
            </div>
            {crisis ? <Alert tone="warning" title="Kami peduli dengan keselamatanmu">{SAFETY_MESSAGE}</Alert> : null}
            {error ? <Alert tone="error" title={error} /> : null}
            {posted ? (
              <Alert tone="success" title="Pertanyaan terkirim">
                Pertanyaanmu sudah muncul di daftar. <Link href={`/komunitas/${posted.id}`} className="font-medium underline underline-offset-4">Buka pertanyaan</Link>. Kamu mendapat notifikasi saat ada konsultan yang menjawab.
              </Alert>
            ) : null}
            <Button type="submit" loading={busy}>Kirim pertanyaan</Button>
          </form>
        ) : null}
      </Card>

      <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
        <div className="space-y-1.5">
          <label htmlFor="cari-tanya" className="sr-only">Cari pertanyaan</label>
          <Input id="cari-tanya" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari pertanyaan" />
        </div>
        <ul aria-label="Filter bidang" className="flex flex-wrap gap-2">
          {[{ id: "all" as const, name: "Semua" }, ...CATEGORIES].map((item) => {
            const active = category === item.id;
            return (
              <li key={item.id}>
                <button type="button" aria-pressed={active} onClick={() => setCategory(item.id)}
                  className={cn("min-h-9 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", active ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-surface hover:bg-surface-muted")}>
                  {item.name}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {loadError ? <Alert tone="warning" title="Pertanyaan pengguna belum dapat dimuat">{loadError} Pertanyaan contoh tetap ditampilkan.</Alert> : null}
      <p role="status" className="text-sm text-muted">{all ? `${questions.length} pertanyaan.` : "Memuat pertanyaan..."}</p>
      {all && questions.length === 0 ? (
        <EmptyState title="Belum ada pertanyaan yang cocok" description="Ubah kata kunci atau bidang, atau ajukan pertanyaan baru." />
      ) : (
        <ul className="space-y-3">
          {questions.map((question) => (
            <li key={question.id}>
              <Link href={`/komunitas/${question.id}`} className="block rounded-xl border border-border bg-surface p-4 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone="info">{findCategory(question.category)?.name}</Badge>
                  {question.seed ? <Badge>Contoh</Badge> : question.mine ? <Badge tone="warning">Pertanyaanmu</Badge> : null}
                </span>
                <span className="mt-2 block font-semibold leading-snug">{question.title}</span>
                <span className="mt-1 line-clamp-2 block text-sm text-muted">{question.body}</span>
                <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span>{question.askedBy}</span>
                  <span>{formatPublished(question.createdAt.slice(0, 10))}</span>
                  <span className="inline-flex items-center gap-1"><MessagesSquare aria-hidden className="size-3.5" /> {question.answers.length === 0 ? "Belum ada jawaban" : `${question.answers.length} jawaban`}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

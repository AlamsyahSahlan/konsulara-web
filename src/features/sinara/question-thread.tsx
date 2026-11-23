"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { ReportButton } from "@/features/platform/report-button";
import { formatPublished } from "@/features/sinara/articles";
import { findCategory } from "@/features/sinara/categories";
import { ConsultantAvatar, ConsultantCard } from "@/features/sinara/consultant-card";
import { useCommunityData } from "@/features/sinara/community-data";
import { CONSULTANTS } from "@/features/sinara/consultants";
import { recommendConsultants } from "@/features/sinara/diagnosis";

// Form jawaban untuk konsultan terverifikasi; admin menjawab sebagai operator atas nama profil contoh.
export function AnswerForm({ questionId, consultantId, onDone }: { questionId: string; consultantId?: string; onDone: () => void }) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [demoId, setDemoId] = useState(consultantId ?? CONSULTANTS[0].id);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/community/questions/${questionId}/answers`, { method: "POST", body: { text, ...(user?.role === "admin" ? { consultantId: demoId } : {}) } });
      setText("");
      onDone();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {user?.role === "admin" && !consultantId ? (
        <label className="block space-y-1.5 text-sm"><span className="font-medium">Menjawab sebagai operator untuk</span>
          <Select value={demoId} onChange={(event) => setDemoId(event.target.value)} options={CONSULTANTS.map((item) => ({ value: item.id, label: `${item.name} (profil contoh)` }))} />
        </label>
      ) : null}
      <label htmlFor={`jawab-${questionId}`} className="text-sm font-medium">Jawabanmu sebagai konsultan</label>
      <Textarea id={`jawab-${questionId}`} rows={4} value={text} maxLength={1200} onChange={(event) => setText(event.target.value)} />
      {error ? <Alert tone="error" title={error} /> : null}
      <Button size="sm" loading={busy} onClick={send}>Kirim jawaban</Button>
    </div>
  );
}

export function QuestionThread({ id }: { id: string }) {
  const { user } = useAuth();
  const { questions, error, reload } = useCommunityData();
  if (!questions) return <p role="status" className="text-sm text-muted">Memuat pertanyaan...</p>;
  const question = questions.find((item) => item.id === id);
  if (!question) {
    return (
      <div className="space-y-3">
        {error ? <Alert tone="warning" title="Pertanyaan belum dapat dimuat">{error}</Alert> : null}
        <EmptyState
          title="Pertanyaan tidak ditemukan"
          description="Pertanyaan mungkin sudah dihapus atau disembunyikan moderator."
          action={<Link href="/komunitas" className={buttonVariants()}>Kembali ke Komunitas</Link>}
        />
      </div>
    );
  }
  const category = findCategory(question.category);
  const consultants = recommendConsultants(question.category, [], 2);
  const canAnswer = user && (user.role === "konsultan" || user.role === "admin");

  return (
    <div className="space-y-8">
      <nav aria-label="Jejak halaman" className="text-sm text-muted">
        <Link href="/komunitas" className="underline-offset-4 hover:underline">Komunitas</Link> / <span aria-current="page">Pertanyaan</span>
      </nav>

      <article className="max-w-3xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{category?.name}</Badge>
          {question.seed ? <Badge>Contoh</Badge> : null}
        </div>
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight">{question.title}</h1>
        <p className="text-sm text-muted">{question.askedBy} · {formatPublished(question.createdAt.slice(0, 10))}</p>
        <p className="whitespace-pre-line leading-relaxed">{question.body}</p>
        {!question.seed && !question.mine ? <ReportButton targetType="question" targetId={question.id} /> : null}
      </article>

      <section aria-labelledby="jawaban" className="max-w-3xl space-y-4">
        <h2 id="jawaban" className="font-serif text-xl font-semibold">{question.answers.length === 0 ? "Belum ada jawaban" : `${question.answers.length} jawaban konsultan`}</h2>
        {question.answers.length === 0 ? <p className="text-sm text-muted">Konsultan terverifikasi di bidang ini akan melihat pertanyaanmu di portalnya.</p> : (
          <ul className="space-y-4">
            {question.answers.map((answer) => (
              <li key={answer.id}>
                <Card as="article" className="space-y-3">
                  <div className="flex items-center gap-3">
                    <ConsultantAvatar name={answer.consultantName} id={answer.consultantId} photoUrl={answer.photoUrl} />
                    <div className="min-w-0">
                      <p className="font-semibold"><Link href={`/konsultan/${answer.consultantId}`} className="underline-offset-4 hover:underline">{answer.consultantName}</Link></p>
                      <p className="text-xs text-muted">{answer.consultantTitle} · {formatPublished(answer.createdAt.slice(0, 10))} · {answer.consultantReal ? <span className="font-medium text-success">Terverifikasi</span> : <span>Profil contoh</span>}</p>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed">{answer.text}</p>
                  {answer.consultantReal ? <ReportButton targetType="answer" targetId={answer.id} /> : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">Jawaban bersifat umum dan bukan nasihat profesional yang disesuaikan dengan kondisi usahamu.</p>
        {canAnswer ? <Card className="space-y-2"><h3 className="font-semibold">Jawab pertanyaan ini</h3><AnswerForm questionId={question.id} onDone={() => { void reload(); }} /></Card> : null}
      </section>

      <section aria-labelledby="lanjut" className="space-y-3">
        <h2 id="lanjut" className="font-serif text-xl font-semibold">Ingin jawaban yang lebih personal?</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {consultants.map((consultant) => <li key={consultant.id} className="flex"><ConsultantCard consultant={consultant} category={question.category} /></li>)}
        </ul>
      </section>
    </div>
  );
}

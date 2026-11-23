"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, RotateCcw, Send, Sparkles, User } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { diagnosisFromAI, replyText } from "@/features/sinara/ai-diagnosis";
import {
  SAFETY_MESSAGE, displayText, greeting, greetingAI, initialChatState, isCrisisMessage, respond,
  type AgentMessage, type ChatState,
} from "@/features/sinara/chat-engine";
import {
  CONSULT_DEADLINE_MS, CONSULT_MAX_MESSAGES, CONSULT_MAX_TEXT, consultResponseSchema, consultStatusSchema,
  type ConsultProvider, type ConsultRequest, type ConsultStatus,
} from "@/features/sinara/consult-contract";
import { DiagnosisCard } from "@/features/sinara/diagnosis-card";
import { cn } from "@/lib/cn";

type Mode = "mock" | ConsultProvider;
type ChatLine = ({ role: "user"; text: string } | ({ role: "agent" } & AgentMessage)) & { id: number };
type StatusState = ConsultStatus | "loading" | "unavailable";

const CLIENT_TIMEOUT_MS = CONSULT_DEADLINE_MS + 10000;
const PROVIDER_NAME: Record<ConsultProvider, string> = { gemini: "Gemini", copilot: "Copilot" };

function start(initialText: string, mode: Mode): { lines: ChatLine[]; state: ChatState } {
  let nextId = 0;
  const lines: ChatLine[] = [{ id: nextId++, role: "agent", ...(mode === "mock" ? greeting() : greetingAI(mode)) }];
  let state = initialChatState();
  const text = initialText.trim();
  if (text && mode === "mock") {
    lines.push({ id: nextId++, role: "user", text });
    const result = respond(state, text);
    state = result.state;
    for (const reply of result.replies) lines.push({ id: nextId++, role: "agent", ...reply });
  }
  return { lines, state };
}

function conversationFor(lines: readonly ChatLine[]): ConsultRequest["messages"] {
  const firstUser = lines.findIndex((line) => line.role === "user");
  return lines.slice(Math.max(0, firstUser))
    .map((line) => ({ role: line.role, text: line.text.slice(0, CONSULT_MAX_TEXT) }))
    .slice(-CONSULT_MAX_MESSAGES);
}

async function askAI(provider: ConsultProvider, messages: ConsultRequest["messages"], signal: AbortSignal) {
  const response = await fetch("/api/consult", {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify({ consent: true, provider, messages }),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (body as { error?: { message?: unknown } } | null)?.error?.message;
    throw new Error(typeof message === "string" ? message : `Permintaan ke ${PROVIDER_NAME[provider]} gagal.`);
  }
  const parsed = consultResponseSchema.safeParse(body);
  if (!parsed.success) throw new Error("Respons server tidak sesuai kontrak. Jawaban tidak ditampilkan.");
  return parsed.data;
}

export function ChatView({ initialText = "" }: { initialText?: string }) {
  const [initial] = useState(() => start(initialText, "mock"));
  const [mode, setMode] = useState<Mode>("mock");
  const [lines, setLines] = useState<ChatLine[]>(initial.lines);
  const [state, setState] = useState<ChatState>(initial.state);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<StatusState>("loading");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(initial.lines.length);
  const abortRef = useRef<AbortController | null>(null);
  const interactedRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/consult", { signal: controller.signal })
      .then((response) => response.json())
      .then((body: unknown) => {
        if (controller.signal.aborted) return;
        const parsed = consultStatusSchema.safeParse(body);
        setStatus(parsed.success ? parsed.data : "unavailable");
        // Gemini dipilih otomatis bila key siap, sementara mode MOCK tetap tersedia bagi yang menolak kirim data ke AI.
        if (parsed.success && parsed.data.gemini?.ready && !interactedRef.current) {
          const fresh = start("", "gemini");
          idRef.current = fresh.lines.length;
          setLines(fresh.lines);
          setState(fresh.state);
          setMode("gemini");
          setDraft(initialText.trim().slice(0, 1000));
        }
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("unavailable"); });
    return () => controller.abort();
  }, [initialText]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (lines.length <= 1 && !pending) return;
    const container = logRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [lines, pending]);

  function append(...added: Array<{ role: "user"; text: string } | ({ role: "agent" } & AgentMessage)>) {
    const withIds = added.map((line) => ({ ...line, id: idRef.current++ }) as ChatLine);
    setLines((current) => [...current, ...withIds]);
    return withIds;
  }

  function sendMock(value: string) {
    const result = respond(state, value);
    if (result.replies.length === 0) return;
    append({ role: "user", text: displayText(value) }, ...result.replies.map((reply) => ({ role: "agent" as const, ...reply })));
    setState(result.state);
  }

  async function sendAI(provider: ConsultProvider, value: string) {
    const text = displayText(value).trim().slice(0, 1000);
    if (!text || pending || !consent) return;
    const [userLine] = append({ role: "user", text });
    if (isCrisisMessage(text)) {
      append({ role: "agent", text: SAFETY_MESSAGE });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    setPending(true);
    try {
      const { result } = await askAI(provider, conversationFor([...lines, userLine]), controller.signal);
      if (abortRef.current !== controller) return;
      const diagnosis = diagnosisFromAI(result, provider);
      append({ role: "agent", text: replyText(result), ...(diagnosis ? { diagnosis } : {}) });
    } catch (error) {
      if (abortRef.current !== controller) return;
      const reason = controller.signal.aborted ? "Permintaan melewati batas waktu." : error instanceof Error ? error.message : "Permintaan gagal.";
      append({ role: "agent", text: `${PROVIDER_NAME[provider]} tidak dapat menjawab: ${reason} Tidak ada jawaban pengganti otomatis. Kamu bisa mengirim ulang atau beralih ke mode lain.` });
    } finally {
      clearTimeout(timer);
      if (abortRef.current === controller) { abortRef.current = null; setPending(false); }
    }
  }

  function send(value: string) {
    interactedRef.current = true;
    if (mode === "mock") sendMock(value);
    else void sendAI(mode, value);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    send(draft);
    setDraft("");
  }

  function reset(next: Mode) {
    abortRef.current?.abort();
    abortRef.current = null;
    const fresh = start("", next);
    idRef.current = fresh.lines.length;
    setLines(fresh.lines);
    setState(fresh.state);
    setDraft("");
    setPending(false);
    if (next !== mode) setConsent(false);
    setMode(next);
  }

  const copilotReady = typeof status === "object" && status.ready;
  const gemini = typeof status === "object" ? status.gemini : undefined;
  const modes: readonly (readonly [Mode, string, boolean])[] = [
    ["mock", "MOCK (aturan)", true],
    ...(gemini?.ready ? [["gemini", "Gemini (AI)", true] as const] : []),
    ["copilot", "Copilot SDK (AI)", copilotReady],
  ];
  const lastAgentId = [...lines].reverse().find((line) => line.role === "agent")?.id;
  const inputBlocked = pending || (mode !== "mock" && !consent);
  const copilotNotice = typeof status === "object" && !status.ready
    ? (/COPILOT_USAGE_CONFIRMED|\.env/i.test(status.reason) ? "Fitur ini belum diaktifkan oleh pengelola situs." : status.reason)
    : null;

  return (
    <Card className="flex flex-col gap-4 p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 items-center justify-center rounded-full bg-brand text-brand-foreground"><Bot aria-hidden className="size-5" /></span>
          <div>
            <p className="text-sm font-semibold">CHIKA · Agen Chat Konsulara</p>
            <p className="text-xs text-muted">
              {mode === "gemini" && gemini
                ? "Mode Gemini AI aktif. Percakapan tidak disimpan di server Konsulara."
                : mode === "copilot" && typeof status === "object"
                  ? `Copilot SDK · model ${status.model}. Percakapan tidak disimpan aplikasi.`
                  : "Mode lokal (aturan tanpa AI). Data tetap di perambanmu dan tidak dikirim keluar."}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => reset(mode)}><RotateCcw aria-hidden className="size-4" /> Mulai ulang</Button>
      </div>

      <div className="space-y-3 px-5">
        <div role="group" aria-label="Mode agen" className="flex flex-wrap gap-2">
          {modes.map(([value, label, enabled]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              disabled={!enabled}
              onClick={() => { interactedRef.current = true; if (mode !== value) reset(value); }}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60",
                mode === value ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-surface hover:bg-surface-muted",
              )}
            >
              {value !== "mock" ? <Sparkles aria-hidden className="size-4" /> : null}{label}
            </button>
          ))}
        </div>
        {status === "loading" ? <p role="status" className="text-xs text-muted">Memeriksa mode asisten...</p> : null}
        {status === "unavailable" ? <p className="text-xs text-muted">Status layanan AI tidak dapat dimuat. Mode lokal tetap dapat digunakan.</p> : null}
        {copilotNotice && !gemini?.ready ? <p className="text-xs text-muted">Copilot SDK belum aktif: {copilotNotice}</p> : null}
        {mode === "gemini" ? (
          <div className="space-y-2">
            <Alert tone="warning" title="Pesanmu dikirim ke layanan Gemini (Google)">
              Pesan akan diproses model AI Google. Pada Free Tier, Google dapat memakai data untuk meningkatkan layanannya. Jangan menulis data pribadi, rahasia usaha, atau data pelanggan.
            </Alert>
            <label className="inline-flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
              Saya mengerti dan setuju pesan percakapan ini dikirim ke Gemini.
            </label>
          </div>
        ) : null}
        {mode === "copilot" ? (
          <div className="space-y-2">
            <Alert tone="warning" title="Pesanmu dikirim ke layanan Copilot (GitHub)">
              Pesan akan diproses model AI dan memakai kuota akun pemilik server. Jangan menulis data pribadi, rahasia usaha, atau data pelanggan.
            </Alert>
            <label className="inline-flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
              Saya mengerti dan setuju pesan percakapan ini dikirim ke Copilot.
            </label>
          </div>
        ) : null}
      </div>

      <div ref={logRef} role="log" aria-label="Percakapan dengan Agen Chat" aria-live="polite" className="max-h-[32rem] min-h-72 space-y-4 overflow-y-auto px-5">
        {lines.map((line) => (
          <div key={line.id} className={cn("flex gap-3", line.role === "user" && "flex-row-reverse")}>
            <span aria-hidden className={cn("mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full", line.role === "user" ? "bg-accent-soft text-accent-strong" : "bg-brand-soft text-brand-strong")}>
              {line.role === "user" ? <User className="size-4" /> : <Bot className="size-4" />}
            </span>
            <div className={cn("min-w-0 max-w-[85%] space-y-3", line.role === "user" && "text-right")}>
              <p className={cn("inline-block whitespace-pre-line rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed", line.role === "user" ? "bg-brand text-brand-foreground" : "bg-surface-muted")}>
                <span className="sr-only">{line.role === "user" ? "Kamu: " : "Agen: "}</span>
                {line.text}
              </p>
              {line.role === "agent" && line.diagnosis ? <div className="text-left"><DiagnosisCard diagnosis={line.diagnosis} /></div> : null}
              {line.role === "agent" && line.quickReplies && line.id === lastAgentId ? (
                <ul className="flex flex-wrap gap-2 text-left">
                  {line.quickReplies.map((reply) => (
                    <li key={reply.value}>
                      <button
                        type="button"
                        disabled={inputBlocked}
                        onClick={() => send(reply.value)}
                        className="min-h-9 rounded-full border border-brand px-3 py-1.5 text-sm text-brand-strong transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {reply.label}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ))}
        {pending ? <p role="status" className="text-sm text-muted">CHIKA sedang menyusun jawaban...</p> : null}
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-border p-4">
        <label htmlFor="chat-input" className="sr-only">Pesan untuk Agen Chat</label>
        <Input
          id="chat-input"
          value={draft}
          maxLength={1000}
          autoComplete="off"
          disabled={inputBlocked}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={mode !== "mock" && !consent ? "Centang persetujuan di atas untuk mulai mengirim" : mode === "gemini" ? "Tanya apa saja..." : "Tulis masalah bisnismu di sini..."}
        />
        <Button type="submit" disabled={inputBlocked || !draft.trim()}><Send aria-hidden className="size-4" /> Kirim</Button>
      </form>
    </Card>
  );
}

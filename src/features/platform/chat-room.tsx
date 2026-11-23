"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Flag, Send } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { formatClock, formatDateTime } from "@/features/platform/format";
import { formatDateLabel } from "@/features/sinara/booking";
import { CHANNEL_LABEL, type Channel } from "@/features/sinara/consultants";
import type { ConversationView, MessageView } from "@/server/platform/chat";
import { cn } from "@/lib/cn";

export function ConversationList() {
  const [items, setItems] = useState<ConversationView[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => api<{ conversations: ConversationView[] }>("/api/conversations")
      .then((data) => { if (active) { setItems(data.conversations); setError(null); } })
      .catch((failure) => { if (active) setError(errorText(failure)); });
    void load();
    const timer = window.setInterval(load, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  if (error && !items) return <Alert tone="error" title={error} />;
  if (!items) return <p role="status" className="text-sm text-muted">Memuat percakapan...</p>;
  if (items.length === 0) {
    return <EmptyState title="Belum ada ruang chat" description="Ruang chat dibuka otomatis setelah konsultan mengonfirmasi sesimu." action={<Link href="/janji" className={buttonVariants()}>Ke Janji Saya</Link>} />;
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={`/konsultasi/${item.id}`} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <Card className="space-y-1.5 hover:bg-surface-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{item.otherName}</p>
                <div className="flex items-center gap-2">
                  {item.unread > 0 ? <Badge tone="info">{item.unread} baru</Badge> : null}
                  <Badge tone={item.status === "open" ? "success" : "neutral"}>{item.status === "open" ? "Terbuka" : "Ditutup"}</Badge>
                </div>
              </div>
              <p className="text-xs text-muted">{formatDateLabel(item.date)} pukul {item.time} · {CHANNEL_LABEL[item.channel as Channel] ?? item.channel}{item.viewerRole === "operator" ? ` · sebagai operator ${item.consultantName}` : ""}</p>
              {item.lastText ? <p className="truncate text-sm text-muted">{item.lastText}</p> : <p className="text-sm text-muted">Belum ada pesan.</p>}
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ReportMessage({ message, onDone }: { message: MessageView; onDone: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    try {
      await api("/api/reports", { method: "POST", body: { targetType: "message", targetId: String(message.id), reason } });
      setOpen(false);
      onDone("Laporan terkirim. Admin akan meninjaunya.");
    } catch (failure) {
      setError(errorText(failure));
    }
  }

  if (!open) return <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-xs text-muted underline underline-offset-4"><Flag aria-hidden className="size-3" /> Laporkan</button>;
  return (
    <div className="mt-1 w-full max-w-sm space-y-2 rounded-md border border-border bg-surface p-2">
      <label htmlFor={`lapor-${message.id}`} className="text-xs font-medium">Alasan laporan</label>
      <Input id={`lapor-${message.id}`} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} placeholder="Jelaskan singkat (minimal 10 karakter)" />
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
      <div className="flex gap-2"><Button size="sm" onClick={send}>Kirim laporan</Button><Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Batal</Button></div>
    </div>
  );
}

export function ChatRoom({ id }: { id: string }) {
  const [conversation, setConversation] = useState<ConversationView | null>(null);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [status, setStatus] = useState<"open" | "closed">("open");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const lastId = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);

  const poll = useCallback(async (full = false) => {
    try {
      if (full) lastId.current = 0;
      const data = await api<{ messages: MessageView[]; status: "open" | "closed" }>(`/api/conversations/${id}/messages?after=${lastId.current}`);
      setStatus(data.status);
      if (data.messages.length > 0) {
        lastId.current = data.messages[data.messages.length - 1].id;
        setMessages((current) => (full ? data.messages : [...current, ...data.messages.filter((item) => !current.some((existing) => existing.id === item.id))]));
      }
      setError(null);
    } catch (failure) {
      setError(errorText(failure));
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    api<{ conversation: ConversationView }>(`/api/conversations/${id}`)
      .then((data) => { if (active) setConversation(data.conversation); })
      .catch((failure) => { if (active) setError(errorText(failure)); });
    void poll(true);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void poll(); }, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [id, poll]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await api(`/api/conversations/${id}/messages`, { method: "POST", body: { text } });
      setText("");
      await poll();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setSending(false);
    }
  }

  if (!conversation) return error ? <Alert tone="error" title={error} /> : <p role="status" className="text-sm text-muted">Memuat ruang chat...</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <nav aria-label="Jejak halaman" className="text-sm text-muted">
        <Link href="/konsultasi" className="underline-offset-4 hover:underline">Ruang Chat</Link> / <span aria-current="page">{conversation.otherName}</span>
      </nav>
      <Card className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-serif text-xl font-semibold">{conversation.otherName}</h1>
          <Badge tone={status === "open" ? "success" : "neutral"}>{status === "open" ? "Sesi berlangsung" : "Percakapan ditutup"}</Badge>
        </div>
        <p className="text-sm text-muted">{formatDateLabel(conversation.date)} pukul {conversation.time} · {CHANNEL_LABEL[conversation.channel as Channel] ?? conversation.channel}</p>
      </Card>
      {conversation.viewerRole === "operator" ? <Alert tone="info" title={`Kamu membalas sebagai Operator Konsulara untuk ${conversation.consultantName}`}>Profil ini adalah contoh, jadi balasan datang dari tim Konsulara.</Alert> : null}
      <Alert tone="info" title="Jaga privasi">Jangan bagikan kata sandi, nomor kartu, atau data rahasia. Pesan yang melanggar dapat dilaporkan ke admin.</Alert>
      {notice ? <Alert tone="success" title={notice} /> : null}
      {error ? <Alert tone="error" title={error} /> : null}

      <Card className="h-[28rem] space-y-3 overflow-y-auto" role="log" aria-live="polite" aria-label="Pesan percakapan">
        {messages.length === 0 ? <p className="text-sm text-muted">Belum ada pesan. Mulailah percakapan.</p> : messages.map((message) => (
          <div key={message.id} className={cn("flex flex-col", message.mine ? "items-end" : "items-start")}>
            <div className={cn("max-w-[85%] rounded-lg px-3 py-2 text-sm", message.mine ? "bg-brand text-brand-foreground" : "bg-surface-muted")}>
              <p className="text-xs font-semibold opacity-80">{message.mine ? "Kamu" : message.senderName}</p>
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <time dateTime={message.createdAt} title={formatDateTime(message.createdAt)} className="text-xs text-muted">{formatClock(message.createdAt)}</time>
              {!message.mine ? <ReportMessage message={message} onDone={setNotice} /> : null}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </Card>

      {status === "open" ? (
        <form onSubmit={send} className="space-y-2" noValidate>
          <label htmlFor="pesan-chat" className="sr-only">Tulis pesan</label>
          <Textarea id="pesan-chat" rows={3} value={text} maxLength={1000} onChange={(event) => setText(event.target.value)} placeholder="Tulis pesan..." />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted">{text.length}/1000</p>
            <Button type="submit" loading={sending} disabled={!text.trim()}><Send aria-hidden className="size-4" /> Kirim</Button>
          </div>
        </form>
      ) : <Alert tone="info" title="Percakapan ini sudah ditutup">Sesi selesai atau dibatalkan, jadi pesan baru tidak dapat dikirim. Riwayat tetap dapat dibaca.</Alert>}
    </div>
  );
}

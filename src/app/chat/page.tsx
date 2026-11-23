import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { ChatView } from "@/features/sinara/chat-view";

export const metadata: Metadata = { title: "Chat dengan Agen" };

type Search = Promise<{ q?: string | string[] }>;

async function Chat({ searchParams }: { searchParams: Search }) {
  const { q } = await searchParams;
  const initialText = ((Array.isArray(q) ? q[0] : q) ?? "").slice(0, 300);
  return <ChatView initialText={initialText} />;
}

export default function ChatPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Chat Konsultasi Awal"
        description="Ngobrol dengan Agen Chat untuk mengenali masalah bisnismu, lalu lanjut ke konsultan manusia lewat jadwal sesi."
      />
      <Alert tone="info" title="Ini asisten otomatis, bukan konsultan manusia">
        Agen Chat membantu analisis awal. Untuk sesi bersama konsultan, pilih konsultan dan{" "}
        <Link href="/konsultan" className="font-medium underline underline-offset-4">buat janji</Link>.
      </Alert>
      <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat chat...</p>}>
        <Chat searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";

import { ChatRoom } from "@/features/platform/chat-room";
import { RequireAuth } from "@/features/platform/require-auth";

export const metadata: Metadata = { title: "Ruang Konsultasi", robots: { index: false } };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RequireAuth next={`/konsultasi/${id}`}><ChatRoom id={id} /></RequireAuth>;
}

export default function KonsultasiRoomPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat ruang chat...</p>}>
      <Content params={params} />
    </Suspense>
  );
}

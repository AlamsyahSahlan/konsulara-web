import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { ConversationList } from "@/features/platform/chat-room";
import { RequireAuth } from "@/features/platform/require-auth";

export const metadata: Metadata = { title: "Ruang Chat", robots: { index: false } };

export default function KonsultasiPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Ruang Chat" description="Percakapan dengan konsultan untuk sesi yang sudah dikonfirmasi." />
      <RequireAuth next="/konsultasi"><ConversationList /></RequireAuth>
    </div>
  );
}

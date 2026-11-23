"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";

type Notice = { id: string; channel: "inapp" | "email" | "whatsapp"; event: string; title: string; body: string; link: string | null; status: string; createdAt: string; readAt: string | null };

export function NotificationList() {
  const { refresh } = useAuth();
  const { data, error: loadError, reload } = useApi<{ notifications: Notice[] }>("/api/notifications");
  const [failure, setFailure] = useState<string | null>(null);
  const items = data ? data.notifications.filter((item) => item.channel === "inapp") : null;
  const error = failure ?? loadError;

  async function mark(id: string) {
    try {
      await api("/api/notifications", { method: "POST", body: { id } });
      setFailure(null);
      reload();
      await refresh();
    } catch (e) {
      setFailure(errorText(e));
    }
  }

  if (error && !items) return <Alert tone="error" title={error} />;
  if (!items) return <p role="status" className="text-sm text-muted">Memuat notifikasi...</p>;
  if (items.length === 0) return <EmptyState title="Belum ada notifikasi" description="Kabar tentang janji, pembayaran, dan pesan akan muncul di sini." />;
  const unread = items.filter((item) => !item.readAt).length;

  return (
    <div className="space-y-4">
      {failure ? <Alert tone="error" title={failure} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{unread} belum dibaca</p>
        {unread > 0 ? <Button variant="secondary" size="sm" onClick={() => mark("all")}>Tandai semua dibaca</Button> : null}
      </div>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id}>
            <Card as="article" className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{item.title}</h2>
                <div className="flex items-center gap-2">
                  {!item.readAt ? <Badge tone="info">Baru</Badge> : null}
                  <time dateTime={item.createdAt} className="text-xs text-muted">{formatDateTime(item.createdAt)}</time>
                </div>
              </div>
              <p className="text-sm text-muted">{item.body}</p>
              <div className="flex flex-wrap gap-3 pt-1 text-sm">
                {item.link ? <Link href={item.link} onClick={() => { if (!item.readAt) void mark(item.id); }} className="font-medium underline underline-offset-4">Buka</Link> : null}
                {!item.readAt ? <button type="button" onClick={() => mark(item.id)} className="text-muted underline underline-offset-4">Tandai dibaca</button> : null}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

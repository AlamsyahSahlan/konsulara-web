"use client";

import { useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/features/platform/api-client";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import type { ArticleAdminDto } from "@/server/platform/articles";
import { AdminActionDialog } from "@/features/admin/action-dialog";

const EMPTY = { title: "", excerpt: "", category: "Keuangan", body: "", published: false };

function ArticleForm({ article, onDone, onCancel }: { article: ArticleAdminDto | null; onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState(article ? { title: article.title, excerpt: article.excerpt, category: article.category, body: article.body, published: article.published } : EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(article ? `/api/admin/articles/${article.id}` : "/api/admin/articles", { method: article ? "PUT" : "POST", body: form });
      onDone();
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="form-artikel" className="space-y-4">
      <h3 id="form-artikel" className="font-semibold">{article ? "Ubah artikel" : "Artikel baru"}</h3>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5"><label htmlFor="a-judul" className="text-sm font-medium">Judul</label><Input id="a-judul" value={form.title} maxLength={120} onChange={(event) => setForm({ ...form, title: event.target.value })} /></div>
        <div className="space-y-1.5"><label htmlFor="a-ringkas" className="text-sm font-medium">Ringkasan</label><Textarea id="a-ringkas" rows={2} value={form.excerpt} maxLength={300} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} /></div>
        <div className="space-y-1.5"><label htmlFor="a-kategori" className="text-sm font-medium">Kategori</label><Input id="a-kategori" value={form.category} maxLength={40} onChange={(event) => setForm({ ...form, category: event.target.value })} /></div>
        <div className="space-y-1.5">
          <label htmlFor="a-isi" className="text-sm font-medium">Isi artikel</label>
          <Textarea id="a-isi" rows={12} value={form.body} maxLength={20000} onChange={(event) => setForm({ ...form, body: event.target.value })} />
          <p className="text-xs text-muted">Pisahkan paragraf dengan baris kosong. Awali baris dengan &quot;## &quot; untuk subjudul dan &quot;- &quot; untuk daftar poin.</p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} className="size-4 accent-[var(--color-brand)]" /> Terbitkan (tampil di halaman Artikel)</label>
        {error ? <Alert tone="error" title={error} /> : null}
        <div className="flex gap-2"><Button type="submit" loading={busy}>Simpan</Button><Button variant="ghost" onClick={onCancel}>Batal</Button></div>
      </form>
    </Card>
  );
}

export function ArticlesPanel() {
  const { data, error: loadError, reload } = useApi<{ articles: ArticleAdminDto[] }>("/api/admin/articles");
  const [deleting, setDeleting] = useState<ArticleAdminDto | null>(null);
  const [editing, setEditing] = useState<ArticleAdminDto | "new" | null>(null);
  const articles = data?.articles ?? null;
  const error = loadError;

  if (editing) return <ArticleForm key={editing === "new" ? "new" : editing.id} article={editing === "new" ? null : editing} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />;
  if (!articles) return error ? <Alert tone="error" title={error} /> : <p role="status" className="text-sm text-muted">Memuat artikel...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Artikel tambahan dari admin. Untuk menyembunyikan, buka Ubah lalu matikan Terbitkan. Hapus permanen hanya tersedia untuk draf. Artikel bawaan tetap ada di kode.</p>
        <Button onClick={() => setEditing("new")}>Tulis artikel</Button>
      </div>
      {error ? <Alert tone="error" title={error} /> : null}
      {articles.length === 0 ? <EmptyState title="Belum ada artikel admin" description="Tulis artikel pertama untuk ditampilkan di halaman Artikel." /> : (
        <ul className="space-y-3">
          {articles.map((article) => (
            <li key={article.id}>
              <Card className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{article.title}</h3>
                  <Badge tone={article.published ? "success" : "neutral"}>{article.published ? "Terbit" : "Draf"}</Badge>
                </div>
                <p className="text-sm text-muted">{article.excerpt}</p>
                <p className="text-xs text-muted">{article.category} · diperbarui {formatDateTime(article.updatedAt)}</p>
                <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(article)}>Ubah</Button>{!article.published ? <Button size="sm" variant="destructive" onClick={() => setDeleting(article)}>Hapus permanen</Button> : null}</div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {deleting ? <AdminActionDialog title="Hapus artikel permanen" description="Artikel draf ini akan dihapus dan tidak dapat dipulihkan." actionLabel="Hapus permanen" destructive confirmationName={deleting.title} onClose={() => setDeleting(null)} onConfirm={async (input) => { await api(`/api/admin/articles/${deleting.id}`, { method: "DELETE", body: input }); reload(); }} /> : null}
    </div>
  );
}

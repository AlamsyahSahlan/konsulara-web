import "server-only";
import { z } from "zod";

import { parseArticleBody, slugify } from "@/features/sinara/article-body";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { conflict, notFound } from "@/server/platform/errors";
import type { SessionUser } from "@/server/platform/auth";
import { assertAdmin, confirmDeletion, type permanentDeleteSchema } from "@/server/platform/admin-policy";

export const articleSchema = z.strictObject({
  title: z.string().trim().min(10, "Judul minimal 10 karakter.").max(120, "Judul maksimal 120 karakter."),
  excerpt: z.string().trim().min(30, "Ringkasan minimal 30 karakter.").max(300, "Ringkasan maksimal 300 karakter."),
  category: z.string().trim().min(2).max(40),
  body: z.string().trim().min(100, "Isi artikel minimal 100 karakter.").max(20000, "Isi artikel maksimal 20.000 karakter."),
  published: z.boolean(),
});
export type ArticleInput = z.infer<typeof articleSchema>;

type ArticleRow = { id: string; slug: string; title: string; excerpt: string; category: string; body: string; published: number; created_at: string; updated_at: string; published_at: string | null };

export type ArticleDto = {
  id: string; slug: string; title: string; excerpt: string; category: string; published: boolean; publishedAt: string | null; updatedAt: string;
  sections: ReturnType<typeof parseArticleBody>;
};
export type ArticleAdminDto = ArticleDto & { body: string };

function toDto(value: ArticleRow): ArticleAdminDto {
  return {
    id: value.id, slug: value.slug, title: value.title, excerpt: value.excerpt, category: value.category, published: value.published === 1,
    publishedAt: value.published_at, updatedAt: value.updated_at, sections: parseArticleBody(value.body), body: value.body,
  };
}

export function listPublished(): ArticleDto[] {
  return rows<ArticleRow>(getDb().prepare("SELECT * FROM articles WHERE published=1 ORDER BY published_at DESC LIMIT 100").all()).map((item) => {
    const { body, ...publicPart } = toDto(item);
    void body;
    return publicPart;
  });
}

export function getPublished(slug: string): ArticleDto | undefined {
  const found = row<ArticleRow>(getDb().prepare("SELECT * FROM articles WHERE slug=? AND published=1").get(slug));
  if (!found) return undefined;
  const { body, ...publicPart } = toDto(found);
  void body;
  return publicPart;
}

export function listAll(): ArticleAdminDto[] {
  return rows<ArticleRow>(getDb().prepare("SELECT * FROM articles ORDER BY updated_at DESC LIMIT 200").all()).map(toDto);
}

function uniqueSlug(title: string, exceptId?: string): string {
  const base = slugify(title);
  const taken = (slug: string) => {
    const found = row<{ id: string }>(getDb().prepare("SELECT id FROM articles WHERE slug=?").get(slug));
    return found !== undefined && found.id !== exceptId;
  };
  let slug = base;
  for (let n = 2; taken(slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

export function saveArticle(admin: SessionUser, input: ArticleInput, id?: string): ArticleAdminDto {
  const now = nowIso();
  if (!id) {
    const newArticleId = newId();
    transaction((db) => {
      db.prepare("INSERT INTO articles (id,slug,title,excerpt,category,body,published,author_user_id,created_at,updated_at,published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .run(newArticleId, uniqueSlug(input.title), input.title, input.excerpt, input.category, input.body, input.published ? 1 : 0, admin.id, now, now, input.published ? now : null);
      audit(admin.id, "article.create", newArticleId);
    });
    return toDto(row<ArticleRow>(getDb().prepare("SELECT * FROM articles WHERE id=?").get(newArticleId))!);
  }
  const existing = row<ArticleRow>(getDb().prepare("SELECT * FROM articles WHERE id=?").get(id));
  if (!existing) throw notFound("Artikel");
  // Tautan artikel yang sudah terbit tidak diganti agar tidak putus.
  const slug = existing.published === 1 ? existing.slug : uniqueSlug(input.title, id);
  const publishedAt = input.published ? existing.published_at ?? now : existing.published_at;
  try {
    transaction((db) => {
      db.prepare("UPDATE articles SET slug=?, title=?, excerpt=?, category=?, body=?, published=?, updated_at=?, published_at=? WHERE id=?")
        .run(slug, input.title, input.excerpt, input.category, input.body, input.published ? 1 : 0, now, publishedAt, id);
      audit(admin.id, "article.update", id);
    });
  } catch (error) {
    if (error instanceof Error && /UNIQUE/.test(error.message)) throw conflict("Tautan artikel sudah dipakai.");
    throw error;
  }
  return toDto(row<ArticleRow>(getDb().prepare("SELECT * FROM articles WHERE id=?").get(id))!);
}

export function deleteArticle(admin: SessionUser, id: string, input: z.infer<typeof permanentDeleteSchema>): void {
  assertAdmin(admin);
  transaction((db) => {
    const found = row<{ title: string; published: number }>(db.prepare("SELECT title,published FROM articles WHERE id=?").get(id));
    if (!found) throw notFound("Artikel");
    confirmDeletion(found.title, input.confirmationName);
    if (found.published) throw conflict("Sembunyikan artikel terlebih dahulu sebelum menghapus permanen.");
    db.prepare("DELETE FROM articles WHERE id=?").run(id);
    audit(admin.id, "article.delete", id, input.reason);
  });
}

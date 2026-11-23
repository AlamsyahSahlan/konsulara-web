import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { ARTICLES } from "@/features/sinara/articles";
import { SEED_QUESTIONS } from "@/features/sinara/community";
import { listPublicConsultants } from "@/server/platform/consultants";
import { ensurePlatformReady, flushPlatformWrites } from "@/server/platform/db";
import { PROBLEMS } from "@/features/sinara/problems";
import { listServices } from "@/server/platform/services";
import { absoluteUrl } from "@/lib/site";

const STATIC_ROUTES: readonly { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/cek-masalah", priority: 0.9 },
  { path: "/chat", priority: 0.8 },
  { path: "/konsultan", priority: 0.9 },
  { path: "/masalah", priority: 0.9 },
  { path: "/artikel", priority: 0.8 },
  { path: "/komunitas", priority: 0.7 },
  { path: "/jasa", priority: 0.7 },
  { path: "/langganan", priority: 0.7 },
  { path: "/toko", priority: 0.7 },
  { path: "/tentang", priority: 0.4 },
  { path: "/privasi", priority: 0.3 },
  { path: "/syarat", priority: 0.3 },
];

// Hanya halaman publik yang dapat diindeks. Halaman pribadi seperti Janji Saya dan Akun tidak dimasukkan.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  await ensurePlatformReady();
  const dynamic: MetadataRoute.Sitemap = [
    ...listPublicConsultants().map((item) => ({ url: absoluteUrl(`/konsultan/${item.id}`), priority: 0.6 })),
    ...PROBLEMS.map((item) => ({ url: absoluteUrl(`/masalah/${item.slug}`), priority: 0.7 })),
    ...ARTICLES.map((item) => ({ url: absoluteUrl(`/artikel/${item.slug}`), lastModified: item.published, priority: 0.7 })),
    ...SEED_QUESTIONS.map((item) => ({ url: absoluteUrl(`/komunitas/${item.id}`), lastModified: item.createdAt, priority: 0.4 })),
    ...listServices().map((item) => ({ url: absoluteUrl(`/jasa/${item.id}`), priority: 0.5 })),
  ];
  await flushPlatformWrites();
  return [...STATIC_ROUTES.map((item) => ({ url: absoluteUrl(item.path), priority: item.priority })), ...dynamic];
}

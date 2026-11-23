import { BRAND_DESCRIPTION, BRAND_NAME } from "@/components/brand";

// Alamat dasar situs untuk metadata, sitemap, dan tautan kanonis. Atur SITE_URL saat dipasang di domain nyata.
export const SITE_URL = (process.env.SITE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export const SITE_NAME = BRAND_NAME;
export const SITE_DESCRIPTION = BRAND_DESCRIPTION;

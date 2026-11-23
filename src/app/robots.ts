import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

// API, akun, dan Kantor Virtual bersifat pribadi, jadi tidak perlu diindeks mesin pencari.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/", "/office",
        "/akun", "/janji", "/notifikasi", "/konsultasi", "/invoice", "/admin", "/portal-konsultan", "/masuk", "/daftar", "/toko/keranjang",
      ],
    }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

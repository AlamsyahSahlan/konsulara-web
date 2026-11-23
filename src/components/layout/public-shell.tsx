"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";
import { AuthProvider } from "@/features/platform/auth-context";
import { PUBLIC_INFO_ITEMS, PUBLIC_NAV_ITEMS } from "@/features/navigation/public-nav";
import { Brand, BRAND_NAME } from "@/components/brand";

const FOOTER_LINK = "text-white/80 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// Kerangka situs: header, konten, dan footer biru tua.
export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const home = pathname === "/" || pathname === "/konsultan";
  return (
    <AuthProvider>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md focus:outline-2 focus:outline-focus"
        >
          Lewati ke konten utama
        </a>
        <SiteHeader />
        <main
          id="main-content"
          tabIndex={-1}
          className={home ? "min-w-0 flex-1 focus:outline-none" : "mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pb-14 pt-8 focus:outline-none sm:px-6"}
        >
          {children}
        </main>
        <footer className="bg-[#0b2342] text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="space-y-3">
              <Link href="/" aria-label="Konsulara, ke beranda" className="inline-block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Brand tone="light" /></Link>
              <p className="max-w-sm text-sm leading-relaxed text-white/80">
                Temukan masalah bisnismu, lalu terhubung dengan konsultan yang tepat. Agen AI berjalan dalam mode MOCK atau Copilot, pembayaran masih simulasi, dan profil konsultan bertanda &quot;Profil contoh&quot; adalah data fiktif.
              </p>
            </div>
            <nav aria-label="Layanan" className="space-y-2 text-sm">
              <p className="font-bold">Layanan</p>
              <ul className="space-y-1.5">
                {PUBLIC_NAV_ITEMS.map((item) => (
                  <li key={item.href}><Link href={item.href} className={FOOTER_LINK}>{item.label}</Link></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Akun dan konsultan" className="space-y-2 text-sm">
              <p className="font-bold">Akun</p>
              <ul className="space-y-1.5">
                <li><Link href="/masuk" className={FOOTER_LINK}>Masuk</Link></li>
                <li><Link href="/daftar" className={FOOTER_LINK}>Daftar</Link></li>
                <li><Link href="/portal-konsultan" className={FOOTER_LINK}>Untuk Konsultan</Link></li>
                <li><Link href="/office" className={FOOTER_LINK}>Kantor Virtual Tim Agen</Link></li>
              </ul>
            </nav>
            <nav aria-label="Informasi" className="space-y-2 text-sm">
              <p className="font-bold">Informasi</p>
              <ul className="space-y-1.5">
                {PUBLIC_INFO_ITEMS.map((item) => (
                  <li key={item.href}><Link href={item.href} className={FOOTER_LINK}>{item.label}</Link></li>
                ))}
              </ul>
            </nav>
          </div>
          <p className="border-t border-white/15 px-4 py-4 text-center text-xs text-white/75">
            © {BRAND_NAME}. Informasi di situs ini bukan nasihat hukum, pajak, atau keuangan profesional dan bukan jaminan hasil usaha.
          </p>
        </footer>
      </div>
    </AuthProvider>
  );
}

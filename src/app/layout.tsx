import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";

import { AppFrame } from "@/components/layout/app-frame";
import { PublicShell } from "@/components/layout/public-shell";
import { BRAND_DESCRIPTION, BRAND_NAME } from "@/components/brand";
import { SITE_URL } from "@/lib/site";
import { OfficeSimulationProvider } from "@/features/office/office-provider";
import { AgentActivityProvider } from "@/features/agent-registry/activity-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  preload: false,
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: BRAND_NAME,
    template: `%s | ${BRAND_NAME}`,
  },
  description:
    BRAND_DESCRIPTION,
  applicationName: BRAND_NAME,
  openGraph: { siteName: BRAND_NAME, locale: "id_ID", type: "website", description: BRAND_DESCRIPTION },
  twitter: { card: "summary" },
  icons: {
    icon: { url: "/brand-mark.svg", type: "image/svg+xml" },
    apple: { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} ${jakarta.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <OfficeSimulationProvider>
          <AgentActivityProvider>
          <Suspense fallback={<p role="status" className="p-6 text-sm text-muted">Memuat aplikasi...</p>}>
            <AppFrame publicShell={<PublicShell>{children}</PublicShell>}>{children}</AppFrame>
          </Suspense>
          </AgentActivityProvider>
        </OfficeSimulationProvider>
      </body>
    </html>
  );
}

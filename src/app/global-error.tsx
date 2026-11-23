"use client";

import "./globals.css";

import { useEffect } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

// global-error menggantikan root layout, sehingga harus mendefinisikan <html> dan <body> sendiri.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Kesalahan aplikasi", { digest: error.digest });
  }, [error]);

  return (
    <html lang="id">
      <body className="min-h-dvh bg-background p-6 text-foreground antialiased">
        <main id="main-content" className="mx-auto max-w-lg space-y-4 py-12">
          <Alert tone="error" title="Aplikasi mengalami kesalahan">
            <p>Terjadi kesalahan yang tidak terduga. Coba muat ulang aplikasi.</p>
            {error.digest ? <p className="mt-2 font-mono text-xs">Kode referensi: {error.digest}</p> : null}
          </Alert>
          <Button onClick={() => retry()}>Coba lagi</Button>
        </main>
      </body>
    </html>
  );
}

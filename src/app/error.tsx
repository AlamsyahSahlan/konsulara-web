"use client";

import Link from "next/link";
import { useEffect } from "react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";

export default function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Hanya digest yang dicatat; pesan error mentah tidak ditampilkan atau dicatat.
    console.error("Kesalahan pada halaman", { digest: error.digest });
  }, [error]);

  return (
    <section className="mx-auto max-w-lg space-y-4 py-12">
      <Alert tone="error" title="Halaman tidak dapat ditampilkan">
        <p>Terjadi kesalahan saat memuat halaman. Coba lagi, atau kembali ke beranda.</p>
        {error.digest ? <p className="mt-2 font-mono text-xs">Kode referensi: {error.digest}</p> : null}
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => retry()}>Coba lagi</Button>
        <Link href="/" className={buttonVariants({ variant: "secondary" })}>
          Kembali ke beranda
        </Link>
      </div>
    </section>
  );
}

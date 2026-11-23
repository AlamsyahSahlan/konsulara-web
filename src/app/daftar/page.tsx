import type { Metadata } from "next";
import { Suspense } from "react";

import { RegisterForm } from "@/features/platform/auth-forms";

export const metadata: Metadata = { title: "Daftar", robots: { index: false } };

export default function DaftarPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat...</p>}>
      <RegisterForm />
    </Suspense>
  );
}

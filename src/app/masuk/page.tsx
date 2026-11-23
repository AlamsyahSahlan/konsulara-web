import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/features/platform/auth-forms";

export const metadata: Metadata = { title: "Masuk", robots: { index: false } };

export default function MasukPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat...</p>}>
      <LoginForm />
    </Suspense>
  );
}

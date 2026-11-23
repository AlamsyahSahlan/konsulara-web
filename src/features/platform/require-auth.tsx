"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth, type Role } from "@/features/platform/auth-context";

export function loginHref(next?: string): string {
  return next ? `/masuk?next=${encodeURIComponent(next)}` : "/masuk";
}

// Hanya jalur internal yang boleh dipakai sebagai tujuan setelah masuk.
export function safeNext(value: string | null | undefined, fallback = "/"): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : fallback;
}

export function LoginPrompt({ next, message = "Masuk atau daftar dulu untuk melanjutkan." }: { next?: string; message?: string }) {
  return (
    <Card className="space-y-3">
      <p className="font-medium">{message}</p>
      <div className="flex flex-wrap gap-2">
        <Link href={loginHref(next)} className={buttonVariants()}>Masuk</Link>
        <Link href={next ? `/daftar?next=${encodeURIComponent(next)}` : "/daftar"} className={buttonVariants({ variant: "secondary" })}>Daftar gratis</Link>
      </div>
    </Card>
  );
}

// Membungkus halaman khusus pengguna masuk. Peran yang tidak sesuai mendapat penjelasan, bukan halaman kosong.
export function RequireAuth({ roles, next, children }: { roles?: readonly Role[]; next: string; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p role="status" className="text-sm text-muted">Memeriksa sesi masuk...</p>;
  if (!user) return <LoginPrompt next={next} />;
  if (roles && !roles.includes(user.role)) {
    return <Alert tone="warning" title="Halaman ini tidak tersedia untuk perannya akunmu">Akun ini terdaftar sebagai {user.role}. Halaman ini hanya untuk {roles.join(" atau ")}.</Alert>;
  }
  return <>{children}</>;
}

// Mengarahkan pengguna yang sudah masuk keluar dari halaman masuk/daftar.
export function RedirectIfSignedIn({ to }: { to: string }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user) router.replace(to);
  }, [loading, user, to, router]);
  return null;
}

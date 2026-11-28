"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth, type AuthUser, type Role } from "@/features/platform/auth-context";
import { RedirectIfSignedIn, safeNext } from "@/features/platform/require-auth";
import { cn } from "@/lib/cn";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function defaultLandingForRole(role: Role | undefined): string {
  if (role === "admin") return "/admin";
  if (role === "konsultan") return "/portal-konsultan";
  return "/konsultan";
}

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, setUser, refresh } = useAuth();
  const rawNext = params.get("next");
  const requested = safeNext(rawNext, "/");
  const hasExplicitNext = Boolean(rawNext && requested !== "/");
  const next = hasExplicitNext ? requested : defaultLandingForRole(user?.role);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: AuthUser }>("/api/auth/login", { method: "POST", body: { email, password } });
      setUser(data.user);
      void refresh();
      router.replace(hasExplicitNext ? requested : defaultLandingForRole(data.user.role));
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" className="mx-auto w-full max-w-md space-y-5">
      <RedirectIfSignedIn to={next} />
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-semibold">Masuk ke Konsulara</h1>
        <p className="text-sm text-muted">Belum punya akun? <Link href={next === "/" ? "/daftar" : `/daftar?next=${encodeURIComponent(next)}`} className="font-medium underline underline-offset-4">Daftar gratis</Link></p>
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field id="masuk-email" label="Email"><Input id="masuk-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
        <Field id="masuk-sandi" label="Kata sandi"><PasswordInput id="masuk-sandi" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
        {error ? <Alert tone="error" title={error} /> : null}
        <Button type="submit" size="lg" className="w-full" loading={busy}>Masuk</Button>
      </form>
      <p className="text-xs text-muted">
        Lupa kata sandi? <Link href="/lupa-sandi" className="font-medium underline underline-offset-4">Pulihkan kata sandi di sini</Link>.
      </p>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const [step, setStep] = useState<"request" | "verify" | "done">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [simulatedCode, setSimulatedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ ok: true; expiresMinutes: number; simulatedCode: string | null }>("/api/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      setSimulatedCode(res.simulatedCode);
      setStep("verify");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: { email, code, newPassword },
      });
      setStep("done");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" className="mx-auto w-full max-w-md space-y-5">
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-semibold">Pulihkan Kata Sandi</h1>
        <p className="text-sm text-muted">
          Ingat kata sandimu? <Link href="/masuk" className="font-medium underline underline-offset-4">Kembali ke halaman Masuk</Link>
        </p>
      </div>

      {step === "request" ? (
        <form onSubmit={requestCode} className="space-y-4" noValidate>
          <Field id="lupa-email" label="Email akunmu" hint="Kami akan menerbitkan kode pemulihan 6 angka yang berlaku selama 15 menit.">
            <Input id="lupa-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          {error ? <Alert tone="error" title={error} /> : null}
          <Button type="submit" size="lg" className="w-full" loading={busy}>Kirim Kode Pemulihan</Button>
        </form>
      ) : null}

      {step === "verify" ? (
        <form onSubmit={submitReset} className="space-y-4" noValidate>
          <Alert tone="info" title="Periksa kode pemulihan 6 angka">
            Jika alamat <strong>{email}</strong> terdaftar, kode pemulihan telah dicatat untuk dikirim ke emailmu (berlaku 15 menit).
          </Alert>
          {simulatedCode ? (
            <Alert tone="warning" title={`Kode simulasi: ${simulatedCode}`}>
              Penyedia email nyata belum dihubungkan di lingkungan ini, sehingga kode ditampilkan di layar untuk keperluan pengujian alur.
            </Alert>
          ) : null}
          <Field id="reset-kode" label="Kode pemulihan (6 angka)">
            <Input
              id="reset-kode"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="Contoh: 123456"
              required
            />
          </Field>
          <Field id="reset-sandi-baru" label="Kata sandi baru" hint="Minimal 10 karakter, mengandung huruf dan angka.">
            <PasswordInput id="reset-sandi-baru" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </Field>
          {error ? <Alert tone="error" title={error} /> : null}
          <div className="flex flex-col gap-2">
            <Button type="submit" size="lg" className="w-full" loading={busy}>Simpan Kata Sandi Baru</Button>
            <Button type="button" variant="ghost" onClick={() => { setStep("request"); setError(null); }}>Ganti alamat email</Button>
          </div>
        </form>
      ) : null}

      {step === "done" ? (
        <div className="space-y-4">
          <Alert tone="success" title="Kata sandi berhasil diperbarui">
            Seluruh sesi lama pada perangkat lain telah dikeluarkan demi keamanan. Silakan masuk memakai kata sandi barumu.
          </Alert>
          <Link href="/masuk" className="inline-flex h-11 w-full items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-brand-foreground hover:bg-brand-hover">
            Masuk Sekarang
          </Link>
        </div>
      ) : null}
    </Card>
  );
}

const ROLE_OPTIONS: { value: Exclude<Role, "admin">; title: string; text: string }[] = [
  { value: "pebisnis", title: "Pebisnis", text: "Saya punya masalah usaha dan mencari konsultan." },
  { value: "konsultan", title: "Konsultan", text: "Saya ingin menawarkan jasa konsultasi bisnis." },
];

export function RegisterForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { setUser, refresh } = useAuth();
  const initialRole = params.get("peran") === "konsultan" ? "konsultan" : "pebisnis";
  const rawNext = params.get("next");
  const requested = safeNext(rawNext, "/");
  const hasExplicitNext = Boolean(rawNext && requested !== "/");
  const next = hasExplicitNext ? requested : defaultLandingForRole(initialRole);
  const [role, setRole] = useState<Exclude<Role, "admin">>(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: AuthUser }>("/api/auth/register", { method: "POST", body: { name, email, password, role, ...(phone.trim() ? { phone } : {}) } });
      setUser(data.user);
      void refresh();
      router.replace(hasExplicitNext ? requested : defaultLandingForRole(role));
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" className="mx-auto w-full max-w-lg space-y-5">
      <RedirectIfSignedIn to={next} />
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-semibold">Daftar akun Konsulara</h1>
        <p className="text-sm text-muted">Sudah punya akun? <Link href="/masuk" className="font-medium underline underline-offset-4">Masuk</Link></p>
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Saya mendaftar sebagai</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => (
              <label key={option.value} className={cn("cursor-pointer rounded-lg border p-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus", role === option.value ? "border-brand bg-brand-soft" : "border-border-strong hover:bg-surface-muted")}>
                <input type="radio" name="peran" value={option.value} checked={role === option.value} onChange={() => setRole(option.value)} className="sr-only" />
                <span className="block font-semibold">{option.title}</span>
                <span className="text-muted">{option.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {role === "konsultan" ? (
          <Alert tone="info" title="Syarat verifikasi akun konsultan">
            Setelah mendaftar, lengkapi foto profil, data &amp; foto Kartu Tanda Penduduk (KTP), Daftar Riwayat Hidup (CV) format PDF, minimal 1 bukti keahlian (sertifikat, ijazah, atau portofolio), serta rekening bank atas nama KTP. Lulusan baru boleh mendaftar (pengalaman 0 tahun), dan tautan LinkedIn bersifat opsional.
          </Alert>
        ) : null}
        <Field id="daftar-nama" label="Nama lengkap"><Input id="daftar-nama" autoComplete="name" value={name} maxLength={60} onChange={(event) => setName(event.target.value)} required /></Field>
        <Field id="daftar-email" label="Email" hint="Dipakai untuk masuk dan menerima pemberitahuan."><Input id="daftar-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
        <Field
          id="daftar-hp"
          label={role === "konsultan" ? "Nomor HP aktif (wajib untuk konsultan)" : "Nomor HP (opsional)"}
          hint="Contoh: 081234567890. Dipakai untuk verifikasi konsultan dan pemberitahuan WhatsApp bila sudah tersedia."
        >
          <Input id="daftar-hp" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required={role === "konsultan"} />
        </Field>
        <Field id="daftar-sandi" label="Kata sandi" hint="Minimal 10 karakter, mengandung huruf dan angka."><PasswordInput id="daftar-sandi" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
        {error ? <Alert tone="error" title={error} /> : null}
        <Button type="submit" size="lg" className="w-full" loading={busy}>Daftar</Button>
      </form>
      <p className="text-xs text-muted">Dengan mendaftar, kamu menyetujui <Link href="/syarat" className="underline underline-offset-4">Syarat Layanan</Link> dan <Link href="/privasi" className="underline underline-offset-4">Kebijakan Privasi</Link>.</p>
    </Card>
  );
}

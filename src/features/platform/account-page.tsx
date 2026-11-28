"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { api, errorText } from "@/features/platform/api-client";
import { ROLE_LABEL, useAuth, type AuthUser } from "@/features/platform/auth-context";

function ProfileForm({ user }: { user: AuthUser }) {
  const { setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const data = await api<{ user: AuthUser }>("/api/auth/account", { method: "PATCH", body: { name, ...(phone.trim() ? { phone } : {}) } });
      setUser(data.user);
      setMessage({ tone: "success", text: "Profil disimpan." });
    } catch (failure) {
      setMessage({ tone: "error", text: errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="profil" className="space-y-4">
      <h2 id="profil" className="font-semibold">Profil</h2>
      <form onSubmit={save} className="space-y-4" noValidate>
        <div className="space-y-1.5"><label htmlFor="akun-email" className="text-sm font-medium">Email</label><Input id="akun-email" value={user.email} readOnly disabled /></div>
        <div className="space-y-1.5"><label htmlFor="akun-nama" className="text-sm font-medium">Nama</label><Input id="akun-nama" value={name} maxLength={60} onChange={(event) => setName(event.target.value)} autoComplete="name" /></div>
        <div className="space-y-1.5">
          <label htmlFor="akun-hp" className="text-sm font-medium">
            {user.role === "konsultan" ? "Nomor HP aktif (wajib untuk konsultan)" : "Nomor HP (opsional)"}
          </label>
          <Input id="akun-hp" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" required={user.role === "konsultan"} />
        </div>
        {message ? <Alert tone={message.tone} title={message.text} /> : null}
        <Button type="submit" loading={busy}>Simpan profil</Button>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/auth/password", { method: "POST", body: { currentPassword: current, newPassword: next } });
      setCurrent(""); setNext("");
      setMessage({ tone: "success", text: "Kata sandi diganti. Perangkat lain dikeluarkan dari akunmu." });
    } catch (failure) {
      setMessage({ tone: "error", text: errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="sandi" className="space-y-4">
      <h2 id="sandi" className="font-semibold">Ganti kata sandi</h2>
      <form onSubmit={save} className="space-y-4" noValidate>
        <div className="space-y-1.5"><label htmlFor="sandi-lama" className="text-sm font-medium">Kata sandi saat ini</label><PasswordInput id="sandi-lama" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} /></div>
        <div className="space-y-1.5">
          <label htmlFor="sandi-baru" className="text-sm font-medium">Kata sandi baru</label>
          <PasswordInput id="sandi-baru" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />
          <p className="text-xs text-muted">Minimal 10 karakter, mengandung huruf dan angka.</p>
        </div>
        {message ? <Alert tone={message.tone} title={message.text} /> : null}
        <Button type="submit" loading={busy}>Ganti kata sandi</Button>
      </form>
    </Card>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/account", { method: "DELETE", body: { password } });
      setUser(null);
      router.replace("/");
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="hapus" className="space-y-3">
      <h2 id="hapus" className="font-semibold">Hapus akun</h2>
      <p className="text-sm text-muted">Data pribadimu (nama, email, nomor HP) dianonimkan dan kamu keluar dari semua perangkat. Catatan transaksi tetap tersimpan tanpa identitasmu. Tindakan ini tidak dapat dibatalkan.</p>
      <p className="text-sm text-muted">Selesaikan atau batalkan semua janji dan pesanan aktif dahulu. Profil konsultan diarsipkan; catatan transaksi dan ulasan tidak dihapus.</p>
      {open ? (
        <form onSubmit={remove} className="space-y-3" noValidate>
          <div className="space-y-1.5"><label htmlFor="hapus-sandi" className="text-sm font-medium">Masukkan kata sandi untuk konfirmasi</label><PasswordInput id="hapus-sandi" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></div>
          {error ? <Alert tone="error" title={error} /> : null}
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" loading={busy}>Ya, hapus akunku</Button>
            <Button variant="ghost" onClick={() => { setOpen(false); setPassword(""); setError(null); }}>Batal</Button>
          </div>
        </form>
      ) : <Button variant="secondary" onClick={() => setOpen(true)}>Hapus akun...</Button>}
    </Card>
  );
}

export function AccountPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  if (!user) return null;
  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-semibold">{user.name}</p>
          <p className="text-sm text-muted">{user.email}</p>
          <Badge tone="info">{ROLE_LABEL[user.role]}</Badge>
        </div>
        <Button variant="secondary" onClick={async () => { await logout(); router.replace("/"); }}>Keluar</Button>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm user={user} />
        <PasswordForm />
      </div>
      <DeleteAccount />
    </div>
  );
}

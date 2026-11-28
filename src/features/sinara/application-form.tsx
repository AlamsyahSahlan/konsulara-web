"use client";

import { useState, type FormEvent } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, uploadPhoto } from "@/features/platform/api-client";
import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";
import { ConsultantAvatar } from "@/features/sinara/consultant-card";
import type { ConsultantRecord } from "@/server/platform/consultants";

const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

// Mengecilkan foto di browser agar jauh di bawah batas 400 KB sebelum diunggah.
async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height, 640);
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const sx = (bitmap.width - Math.min(bitmap.width, bitmap.height)) / 2;
  const sy = (bitmap.height - Math.min(bitmap.width, bitmap.height)) / 2;
  const crop = Math.min(bitmap.width, bitmap.height);
  context.drawImage(bitmap, sx, sy, crop, crop, 0, 0, side, side);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("canvas");
  return blob;
}

export function PhotoUploader({ record, onDone }: { record: ConsultantRecord; onDone: () => void }) {
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      await uploadPhoto(await shrinkImage(file));
      setVersion((value) => value + 1);
      setMessage({ tone: "success", text: "Foto tersimpan." });
      onDone();
    } catch (failure) {
      setMessage({ tone: "error", text: failure instanceof Error && failure.message === "canvas" ? "Foto tidak dapat diproses. Coba berkas lain." : errorText(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <ConsultantAvatar name={record.name} id={record.id} size="lg" photoUrl={record.photoUrl ? `${record.photoUrl}?v=${version}` : null} />
      <div className="space-y-1.5">
        <label htmlFor="foto-profil" className="text-sm font-medium">Foto wajah profil (wajib sebelum disetujui admin)</label>
        <input id="foto-profil" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }} className="block text-sm" />
        <p className="text-xs text-muted">Foto dipotong persegi dan dikecilkan otomatis. Gunakan foto wajah yang rapi dan sopan agar klien yakin dengan identitasmu.</p>
        {message ? <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-xs text-danger" : "text-xs text-success"}>{message.text}</p> : null}
      </div>
    </div>
  );
}

export function ApplicationForm({ record, onSaved, userName }: { record: ConsultantRecord | null; onSaved: (record: ConsultantRecord) => void; userName: string }) {
  const [form, setForm] = useState({
    name: record?.name ?? userName,
    title: record?.title ?? "",
    categories: (record?.categories ?? []) as CategoryId[],
    experienceYears: String(record?.experienceYears ?? 3),
    priceIdr: String(record?.priceIdr ?? 150000),
    city: record?.city ?? "",
    online: record?.online ?? true,
    inPerson: record?.inPerson ?? false,
    bio: record?.bio ?? "",
    expertise: (record?.expertise ?? []).join(", "),
    days: (record?.days ?? [1, 2, 3, 4, 5]) as number[],
    slots: (record?.slots ?? ["09:00", "10:00", "13:00"]).join(", "),
    credentialsNote: record?.credentialsNote ?? "",
    profileUrl: record?.profileUrl ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  const split = (text: string) => text.split(",").map((item) => item.trim()).filter(Boolean);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const data = await api<{ consultant: ConsultantRecord }>("/api/consultants/me", {
        method: "PUT",
        body: {
          name: form.name, title: form.title, categories: form.categories, experienceYears: Number(form.experienceYears), priceIdr: Number(form.priceIdr),
          city: form.city, online: form.online, inPerson: form.inPerson, bio: form.bio, expertise: split(form.expertise), days: form.days,
          slots: split(form.slots), credentialsNote: form.credentialsNote, profileUrl: form.profileUrl,
        },
      });
      setSaved(true);
      onSaved(data.consultant);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  const field = (id: string, label: string, control: React.ReactNode, hint?: string) => (
    <div className="space-y-1.5"><label htmlFor={id} className="text-sm font-medium">{label}</label>{control}{hint ? <p className="text-xs text-muted">{hint}</p> : null}</div>
  );

  return (
    <Card as="section" aria-labelledby="form-profil" className="space-y-5">
      <h3 id="form-profil" className="font-serif text-xl font-semibold">{record ? "Ubah profil konsultan" : "Lengkapi profil konsultan"}</h3>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("p-nama", "Nama tampilan", <Input id="p-nama" value={form.name} maxLength={80} onChange={(event) => setForm({ ...form, name: event.target.value })} />, "Contoh: Sari Dewi, S.E.")}
          {field("p-judul", "Judul profesi", <Input id="p-judul" value={form.title} maxLength={80} onChange={(event) => setForm({ ...form, title: event.target.value })} />, "Contoh: Konsultan Keuangan UMKM")}
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Bidang keahlian (pilih 1 sampai 3)</legend>
          <div className="flex flex-wrap gap-3">
            {CATEGORIES.map((item) => (
              <label key={item.id} className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.categories.includes(item.id)} onChange={() => setForm({ ...form, categories: toggle(form.categories, item.id) })} className="size-4 accent-[var(--color-brand)]" />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("p-pengalaman", "Pengalaman (tahun)", <Input id="p-pengalaman" type="number" min={0} max={60} value={form.experienceYears} onChange={(event) => setForm({ ...form, experienceYears: event.target.value })} />, "Wajib diisi. Boleh 0 jika baru lulus (fresh graduate).")}
          {field("p-tarif", "Tarif per sesi (Rp)", <Input id="p-tarif" type="number" min={10000} step={5000} value={form.priceIdr} onChange={(event) => setForm({ ...form, priceIdr: event.target.value })} />, "Wajib diisi. Harga penuh untuk 1 sesi 60 menit (tanpa paket diskon). Contoh: 75000 atau 150000.")}
          {field("p-kota", "Kota", <Input id="p-kota" value={form.city} maxLength={60} onChange={(event) => setForm({ ...form, city: event.target.value })} />)}
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.online} onChange={(event) => setForm({ ...form, online: event.target.checked })} className="size-4 accent-[var(--color-brand)]" /> Menerima sesi online (chat, video, telepon)</label>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.inPerson} onChange={(event) => setForm({ ...form, inPerson: event.target.checked })} className="size-4 accent-[var(--color-brand)]" /> Menerima sesi tatap muka</label>
        </div>
        {field("p-bio", "Perkenalan singkat", <Textarea id="p-bio" rows={4} value={form.bio} maxLength={800} onChange={(event) => setForm({ ...form, bio: event.target.value })} />, `${form.bio.length}/800 karakter. Jelaskan siapa yang kamu bantu dan caranya.`)}
        {field("p-keahlian", "Keahlian (pisahkan dengan koma)", <Input id="p-keahlian" value={form.expertise} onChange={(event) => setForm({ ...form, expertise: event.target.value })} />, "Contoh: Arus kas, Harga pokok, Pembukuan sederhana (maksimal 6)")}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Hari praktik</legend>
          <div className="flex flex-wrap gap-3">
            {DAYS.map((label, day) => (
              <label key={label} className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.days.includes(day)} onChange={() => setForm({ ...form, days: toggle(form.days, day) })} className="size-4 accent-[var(--color-brand)]" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {field("p-jam", "Jam sesi (pisahkan dengan koma)", <Input id="p-jam" value={form.slots} onChange={(event) => setForm({ ...form, slots: event.target.value })} />, "Format 24 jam HH:MM, misalnya 09:00, 13:00, 16:00 (maksimal 8). Waktu setempat.")}
        {field("p-kredensial", "Bukti keahlian, pendidikan, atau pengalaman nyata (wajib untuk verifikasi)", <Textarea id="p-kredensial" rows={3} value={form.credentialsNote} maxLength={600} onChange={(event) => setForm({ ...form, credentialsNote: event.target.value })} placeholder="Contoh berpengalaman: Manajer Keuangan 5 tahun, mendampingi pembukuan 20+ UMKM kuliner. Contoh lulusan baru: Lulusan S1 Manajemen (2026), sertifikat pelatihan pemasaran digital, proyek pendampingan kedai kopi kampus." />, "Wajib diisi jujur. Lulusan baru boleh menuliskan ijazah, sertifikat pelatihan, atau proyek kuliah. Hanya dilihat admin untuk pemeriksaan, tidak ditampilkan publik.")}
        {field("p-url", "Tautan LinkedIn atau situs resmi (opsional)", <Input id="p-url" type="url" value={form.profileUrl} maxLength={200} onChange={(event) => setForm({ ...form, profileUrl: event.target.value })} placeholder="https://www.linkedin.com/in/budisantoso" />, "Opsional (tidak wajib). Jika punya akun LinkedIn atau situs portofolio, tautan ini membantu admin memeriksa rekam jejakmu lebih cepat. Hanya dilihat admin.")}
        {error ? <Alert tone="error" title={error} /> : null}
        {saved ? <Alert tone="success" title={record ? "Perubahan disimpan" : "Pengajuan terkirim. Admin akan memverifikasi profilmu."} /> : null}
        <Button type="submit" size="lg" loading={busy}>{record ? "Simpan perubahan" : "Kirim untuk diverifikasi"}</Button>
      </form>
    </Card>
  );
}

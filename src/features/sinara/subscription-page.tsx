"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Crown, MessageCircleQuestion, Quote } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, errorText } from "@/features/platform/api-client";
import { useAuth } from "@/features/platform/auth-context";
import { formatDateTime } from "@/features/platform/format";
import { useApi } from "@/features/platform/use-api";
import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";
import { consultantPhoto } from "@/features/sinara/consultant-card";
import { formatRupiah, type Consultant } from "@/features/sinara/consultants";
import { usePublicConsultants } from "@/features/sinara/public-consultants";
import { Alert } from "@/components/ui/alert";
import { PortraitIllustration } from "@/features/sinara/portrait";
import { SubscriptionHeroVisual } from "@/features/sinara/subscription-hero-visual";
import type { SubscriptionView } from "@/server/platform/subscriptions";
import { cn } from "@/lib/cn";

const PRICE_IDR = 49000;

const CTA = "inline-flex min-h-12 items-center justify-center rounded-md bg-accent px-6 py-3 text-base font-bold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const BENEFITS = [
  { strong: "Chat konsultan tanpa batas", rest: "setiap hari kerja, 08.00–20.00" },
  { strong: "Prioritas jadwal", rest: "saat membuat janji sesi dengan konsultan" },
  { strong: "Diskon 10%", rest: "untuk produk di Konsulara Toko" },
];

const TESTIMONIALS = [
  { seed: "langganan-1", name: "Pemilik warung makan", city: "Makassar", text: "Setiap ada masalah stok atau harga bahan naik, saya tinggal chat. Tidak perlu menunggu jadwal sesi, jawabannya langsung bisa dipraktikkan." },
  { seed: "langganan-2", name: "Penjual hijab online", city: "Bandung", text: "Konsultan bantu cek iklan saya yang boncos tiap minggu. Biayanya jauh lebih hemat dibanding sesi satuan." },
  { seed: "langganan-3", name: "Pemilik laundry", city: "Surabaya", text: "Waktu mau urus NIB dan PIRT, saya tanya langkahnya satu per satu lewat chat. Prosesnya jadi tidak membingungkan." },
  { seed: "langganan-4", name: "Pemilik kedai kopi", city: "Yogyakarta", text: "Saya rutin tanya soal pembukuan sederhana. Sekarang saya tahu untung bersih tiap bulan, bukan cuma omzet." },
];

const INFO = [
  {
    q: "Syarat keikutsertaan",
    a: ["Memiliki akun Konsulara (gratis).", "Berlaku untuk pemilik atau pengelola usaha di Indonesia.", "Satu langganan untuk satu akun dan tidak dapat dipindahtangankan."],
  },
  {
    q: "Cara pembayaran",
    a: ["Pilih Mulai Langganan, lalu masuk ke akunmu.", "Bayar lewat QRIS, transfer bank (virtual account), atau e-wallet.", "Langganan aktif setelah pembayaran tercatat dan berlaku 30 hari."],
  },
  {
    q: "Syarat & ketentuan",
    a: ["Chat dijawab konsultan pada jam layanan. Pertanyaan di luar jam layanan dijawab pada hari kerja berikutnya.", "Langganan mencakup chat, bukan sesi video atau pekerjaan Jasa. Sesi dan Jasa tetap dipesan terpisah.", "Saran konsultan bukan nasihat hukum, pajak, atau keuangan yang mengikat."],
  },
  {
    q: "Pertanyaan yang sering ditanyakan",
    a: ["Bisa berhenti kapan saja? Ya, langganan tidak diperpanjang otomatis.", "Bisa memilih konsultan? Kamu diarahkan ke konsultan sesuai bidang masalahmu, dan bisa meminta konsultan lain.", "Apakah data usahaku aman? Lihat Kebijakan Privasi untuk rincian data yang disimpan."],
  },
];

function categoryPhoto(categoryId: CategoryId, consultants: readonly Consultant[]): { src: string | null; seed: string } {
  const consultant = consultants.find((item) => item.categories[0] === categoryId) ?? consultants.find((item) => item.categories.includes(categoryId));
  return { src: consultant ? consultantPhoto(consultant.id, consultant.photoUrl) : null, seed: consultant?.id ?? categoryId };
}

export function SubscriptionPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: subData, reload: reloadSub } = useApi<{ subscription: SubscriptionView | null }>("/api/subscriptions");
  const [slide, setSlide] = useState(0);
  const [busy, setBusy] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const { data, error } = usePublicConsultants();
  const consultants = error ? [] : data?.consultants ?? [];
  const pages = Math.ceil(TESTIMONIALS.length / 2);
  const shown = TESTIMONIALS.slice(slide * 2, slide * 2 + 2);
  const currentSub = subData?.subscription ?? null;

  async function start() {
    if (!user) {
      router.push("/masuk?next=%2Flangganan");
      return;
    }
    setBusy(true);
    setSubError(null);
    try {
      const res = await api<{ subscription: SubscriptionView }>("/api/subscriptions", { method: "POST", body: {} });
      if (res.subscription.invoice) {
        router.push(`/invoice/${res.subscription.invoice.id}`);
      } else {
        await reloadSub();
      }
    } catch (failure) {
      setSubError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  async function cancelPending(id: string) {
    setBusy(true);
    setSubError(null);
    try {
      await api(`/api/subscriptions/${id}`, { method: "DELETE" });
      await reloadSub();
    } catch (failure) {
      setSubError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-20">
      {currentSub?.status === "aktif" ? (
        <Card className="border-success/40 bg-success-soft/50 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 font-serif text-xl font-bold text-success">
              <Crown aria-hidden className="size-5" /> Keanggotaan Konsulara Plus Aktif
            </p>
            <Badge tone="success">Aktif s.d. {currentSub.endsAt ? formatDateTime(currentSub.endsAt) : "30 hari"}</Badge>
          </div>
          <p className="text-sm text-muted">
            Diskon otomatis 10% di Toko Konsulara sudah aktif untuk akunmu.
            {currentSub.invoice ? <> Lihat atau unduh kuitansi di <Link href={`/invoice/${currentSub.invoice.id}`} className="font-medium underline underline-offset-4">Invoice {currentSub.invoice.number}</Link>.</> : null}
          </p>
        </Card>
      ) : null}

      {currentSub?.status === "menunggu_pembayaran" && currentSub.invoice ? (
        <Card className="border-accent/50 bg-accent-soft/60 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-semibold">Tagihan Konsulara Plus menunggu pembayaran ({currentSub.invoice.number})</p>
            <p className="text-sm text-muted">Selesaikan pembayaran simulasi agar manfaat anggota langsung aktif selama 30 hari.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/invoice/${currentSub.invoice.id}`} className={buttonVariants()}>Bayar Sekarang</Link>
            <Button variant="ghost" loading={busy} onClick={() => cancelPending(currentSub.id)}>Batalkan</Button>
          </div>
        </Card>
      ) : null}

      {subError ? <Alert tone="error" title={subError} /> : null}

      <section aria-labelledby="langganan-judul" className="grid items-center gap-10 rounded-3xl bg-gradient-to-b from-brand-soft to-transparent px-6 py-12 sm:px-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <p className="inline-flex items-center gap-1 font-serif text-2xl font-bold tracking-wide text-brand">
            KONSULARA <span className="rounded-md bg-brand px-2 py-0.5 text-white">PLUS</span>
          </p>
          <h1 id="langganan-judul" className="font-serif text-3xl font-semibold leading-tight sm:text-4xl">
            Langganan <span className="text-brand">Chat Konsultan</span> Bisnis {formatRupiah(PRICE_IDR)}
            <span className="ml-2 align-middle text-base font-normal text-muted">/ bulan</span>
          </h1>
          <ul className="space-y-2">
            {BENEFITS.map((item) => (
              <li key={item.strong} className="flex items-start gap-2 text-sm">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />
                <span><strong>{item.strong}</strong> <span className="text-muted">{item.rest}</span></span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            {currentSub?.status === "aktif" ? (
              <Link href="/toko" className={CTA}>Belanja Buku Diskon 10%</Link>
            ) : (
              <button type="button" disabled={busy || user?.role === "admin"} onClick={() => void start()} className={cn(CTA, "disabled:opacity-60")}>
                {busy ? "Memproses..." : currentSub?.status === "menunggu_pembayaran" ? "Lanjutkan Pembayaran" : "Mulai Langganan"}
              </button>
            )}
            <Badge tone="warning">Pembayaran simulasi</Badge>
          </div>
        </div>
        <SubscriptionHeroVisual consultants={consultants} />
      </section>

      <section aria-labelledby="pilihan-konsultan" className="grid gap-8 rounded-3xl border border-border bg-surface p-8 shadow-sm sm:p-10 lg:grid-cols-[0.8fr_2fr]">
        <h2 id="pilihan-konsultan" className="font-serif text-3xl font-semibold leading-tight">Pilihan Konsultan Terlengkap</h2>
        <div className="space-y-6">
          <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {CATEGORIES.map((category) => {
              const photo = categoryPhoto(category.id, consultants);
              return (
                <li key={category.id}>
                  <Link href={`/konsultan?bidang=${category.id}`} className="group flex items-center gap-4 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
                    <span aria-hidden className="inline-flex size-14 shrink-0 overflow-hidden rounded-full ring-2 ring-border">
                      {photo.src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo.src} alt="" loading="lazy" className="size-full object-cover object-top" />
                      ) : (
                        <PortraitIllustration seed={photo.seed} className="size-full" />
                      )}
                    </span>
                    <span className="text-lg font-semibold group-hover:text-brand group-hover:underline">{category.consultantTitle}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted">Dan bidang usaha lainnya sesuai masalahmu.</p>
        </div>
      </section>

      <section aria-label="Jumlah konsultan" className="rounded-3xl bg-surface-muted px-6 py-12 text-center">
        {error ? <Alert tone="error" title={error} /> : null}
        <p className="text-xl">Sudah ada</p>
        <p className="font-serif text-5xl font-bold text-brand sm:text-6xl">{data && !error ? consultants.length : "..."} konsultan</p>
        <p className="mt-2 text-xl">tersedia untuk dipilih sesuai bidang usahamu</p>
      </section>

      <section aria-labelledby="kata-mereka" className="space-y-8">
        <div className="space-y-2 text-center">
          <h2 id="kata-mereka" className="font-serif text-3xl font-semibold">Kata Mereka tentang Konsulara Plus</h2>
          <p className="text-sm text-muted">Ulasan contoh untuk demo, bukan dari pengguna nyata.</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Ulasan sebelumnya" disabled={slide === 0} onClick={() => setSlide((value) => value - 1)} className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-surface shadow-md hover:bg-brand-soft disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus">
            <ArrowLeft aria-hidden className="size-5" />
          </button>
          <ul aria-live="polite" className="grid flex-1 gap-5 md:grid-cols-2">
            {shown.map((item) => (
              <li key={item.seed} className="relative rounded-xl border border-border bg-surface p-8 text-center shadow-sm">
                <Quote aria-hidden className="absolute left-5 top-5 size-10 text-brand-soft" />
                <p className="relative leading-relaxed">{item.text}</p>
                <p className="mt-4 text-sm font-semibold">{item.name} <span className="font-normal text-muted">· {item.city}</span></p>
              </li>
            ))}
          </ul>
          <button type="button" aria-label="Ulasan berikutnya" disabled={slide >= pages - 1} onClick={() => setSlide((value) => value + 1)} className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-surface shadow-md hover:bg-brand-soft disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus">
            <ArrowRight aria-hidden className="size-5" />
          </button>
        </div>
      </section>

      <section aria-labelledby="info-lain" className="mx-auto max-w-4xl space-y-6">
        <h2 id="info-lain" className="text-center font-serif text-3xl font-semibold">Informasi Lainnya</h2>
        <div className="divide-y divide-border border-y border-border">
          {INFO.map((item) => (
            <details key={item.q} className="group px-2 py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                {item.q}
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <ChevronDown aria-hidden className="size-5 transition-transform group-open:rotate-180" />
                </span>
              </summary>
              <ul className="mt-3 list-inside list-disc space-y-1.5 text-sm text-muted">
                {item.a.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </details>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <span aria-hidden className="inline-flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand"><MessageCircleQuestion className="size-7" /></span>
            <div>
              <p className="font-semibold text-brand">Temukan di FAQ</p>
              <p className="text-sm text-muted">Dapatkan jawaban untuk pertanyaanmu di sini</p>
            </div>
          </div>
          <Link href="/#faq" className={buttonVariants({ variant: "secondary" })}>Baca Sekarang</Link>
        </div>
      </section>

      <div className="sticky bottom-0 z-30 -mx-4 border-t border-border bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur sm:-mx-6 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <p className="text-2xl font-semibold">{formatRupiah(PRICE_IDR)}<span className="text-base font-normal">/bulan</span></p>
          {currentSub?.status === "aktif" ? (
            <Badge tone="success">Konsulara Plus sudah aktif</Badge>
          ) : (
            <button type="button" disabled={busy || user?.role === "admin"} onClick={() => void start()} className={cn(CTA, "sm:px-24 disabled:opacity-60")}>
              {currentSub?.status === "menunggu_pembayaran" ? "Bayar Tagihan" : "Mulai Langganan"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

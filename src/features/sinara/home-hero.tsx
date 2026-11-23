import Link from "next/link";
import {
  ArrowRight, CalendarCheck, CheckCircle2, ClipboardCheck, Clock, MessageCircle, Search, ShieldCheck, ShoppingBag, Star, Wallet, type LucideIcon,
} from "lucide-react";

const QUICK = ["Omzet turun", "Pelanggan sepi", "Arus kas seret", "Stok menumpuk"] as const;

const TRUST: readonly { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Konsultan diverifikasi", text: "Profil diperiksa admin sebelum tampil" },
  { icon: Clock, title: "Jadwal fleksibel", text: "Chat, video, telepon, atau tatap muka" },
  { icon: Wallet, title: "Tarif jelas", text: "Harga per sesi tampil sebelum memesan" },
];

// Hero navy dengan foto konsultan, kartu cuplikan layanan, dan kotak Cek Masalah.
export function HomeHero() {
  return (
    <section aria-labelledby="home-title" className="relative isolate overflow-hidden bg-[#0b2342] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_85%_-10%,rgba(201,151,43,0.28),transparent_60%),radial-gradient(40rem_30rem_at_-5%_110%,rgba(59,110,184,0.35),transparent_60%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px]" />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-32 pt-12 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:pb-40 lg:pt-16 min-[1280px]:px-10">
        <div className="min-w-0 space-y-8">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide">
            <span aria-hidden className="size-2 rounded-full bg-[#e9c36e]" /> Konsultasi bisnis online
          </p>
          <header className="space-y-5">
            <h1 id="home-title" className="font-serif text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.6rem]">
              Masalah usaha? Selesaikan bersama <span className="text-[#e9c36e]">konsultan yang tepat.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
              Ceritakan kondisi usahamu, kenali akar masalahnya, lalu jadwalkan sesi dengan konsultan yang sesuai bidangnya.
            </p>
          </header>
          <div className="max-w-xl space-y-3">
            <form action="/cek-masalah" method="get" aria-label="Cek masalah bisnis" className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl sm:flex-row sm:items-center">
              <label htmlFor="home-q" className="sr-only">Ceritakan masalah bisnismu</label>
              <div className="relative flex-1">
                <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
                <input id="home-q" name="q" maxLength={300} placeholder="Contoh: omzet turun dan pelanggan sepi" className="h-12 w-full rounded-xl bg-transparent pl-12 pr-3 text-base text-foreground placeholder:text-muted focus-visible:outline-none" />
              </div>
              <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                Cek Masalah <ArrowRight aria-hidden className="size-4" />
              </button>
            </form>
            <ul aria-label="Keluhan umum" className="flex flex-wrap gap-2">
              {QUICK.map((label) => (
                <li key={label}>
                  <Link href={`/cek-masalah?q=${encodeURIComponent(label)}`} className="inline-flex rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <ul className="grid gap-4 border-t border-white/15 pt-6 sm:grid-cols-3">
            {TRUST.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#e9c36e]"><Icon className="size-5" /></span>
                <span className="text-sm leading-snug"><span className="block font-bold">{title}</span><span className="text-white/75">{text}</span></span>
              </li>
            ))}
          </ul>
          <p className="max-w-xl text-xs leading-relaxed text-white/70">Pembayaran masih simulasi · Agen MOCK atau AI · Profil bertanda &quot;Profil contoh&quot; adalah data fiktif dan foto hanya ilustrasi · Bukan jaminan hasil usaha</p>
        </div>

        <div aria-hidden className="relative mx-auto h-[30rem] w-full max-w-md sm:h-[34rem] lg:max-w-none">
          <div className="absolute right-0 top-4 h-[88%] w-[74%] translate-x-3 translate-y-3 rounded-[2rem] border-2 border-[#c9972b]/70" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/hero-konsultan.webp" alt="" width={900} height={1100} fetchPriority="high" className="absolute right-0 top-4 h-[88%] w-[74%] rounded-[2rem] object-cover object-top shadow-2xl" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/hero-pemilik-usaha.webp" alt="" width={700} height={860} loading="lazy" className="absolute bottom-0 left-0 h-[46%] w-[40%] rounded-2xl border-4 border-[#0b2342] object-cover object-top shadow-2xl" />
          <div className="absolute left-0 top-20 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-foreground shadow-xl">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-success-soft text-success"><CheckCircle2 className="size-5" /></span>
            <span className="text-sm leading-tight"><span className="block font-bold">Sesi dikonfirmasi</span><span className="text-xs text-muted">Hari ini · 14.00 · Chat</span></span>
          </div>
          <div className="absolute bottom-6 right-0 rounded-xl bg-white px-4 py-3 text-foreground shadow-xl">
            <p className="flex items-center gap-1 text-sm font-bold"><Star className="size-4 fill-accent text-accent" /> 4,9 <span className="font-medium text-muted">· Keuangan</span></p>
            <p className="mt-0.5 text-xs text-muted">Contoh tampilan</p>
          </div>
        </div>
      </div>
    </section>
  );
}

type Service = { href: string; title: string; text: string; icon: LucideIcon; tint: string };

const SERVICES: readonly Service[] = [
  { href: "/cek-masalah", title: "Cek Masalah", text: "Kenali bidang masalah usahamu dalam beberapa menit.", icon: ClipboardCheck, tint: "bg-[#fdf0d5] text-[#8a5a08]" },
  { href: "/konsultan", title: "Buat Janji", text: "Pilih konsultan, jadwal, dan cara konsultasi.", icon: CalendarCheck, tint: "bg-[#e3ebf7] text-[#12325a]" },
  { href: "/chat", title: "Chat Konsultan", text: "Mulai dari chat dengan agen, lanjut ke konsultan.", icon: MessageCircle, tint: "bg-[#dff3ea] text-[#176a40]" },
  { href: "/jasa", title: "Jasa Konsultan", text: "Pesan jasa siap pakai dengan ruang lingkup jelas.", icon: ShoppingBag, tint: "bg-[#f6e3ea] text-[#8f2a4d]" },
];

// Empat layanan utama sebagai kartu yang menumpuk di tepi bawah hero.
export function HomeServices() {
  return (
    <section aria-labelledby="layanan-utama" className="relative z-10 -mt-24 lg:-mt-28">
      <h2 id="layanan-utama" className="sr-only">Layanan utama</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICES.map(({ href, title, text, icon: Icon, tint }) => (
          <li key={href} className="flex">
            <Link href={href} className="group flex w-full flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <span aria-hidden className={`inline-flex size-12 items-center justify-center rounded-xl ${tint}`}><Icon className="size-6" /></span>
              <span className="font-serif text-lg font-bold leading-tight">{title}</span>
              <span className="text-sm leading-relaxed text-muted">{text}</span>
              <span aria-hidden className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-bold text-brand">Buka <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

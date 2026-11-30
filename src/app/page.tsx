import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";

import { AgentCard } from "@/components/feature/agent-card";
import { JsonLd } from "@/components/json-ld";
import { BRAND_NAME } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { AGENTS } from "@/features/agents/definitions";
import { CATEGORIES, QUICK_COMPLAINTS, findCategory } from "@/features/sinara/categories";
import { PublicConsultantList } from "@/features/sinara/public-consultants";
import { HomeHero, HomeServices } from "@/features/sinara/home-hero";
import { ContentStats, Faq } from "@/features/sinara/home-sections";
import { PROBLEMS } from "@/features/sinara/problems";
import { FeaturedServices } from "@/features/sinara/service-catalog";
import { SITE_NAME, absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${BRAND_NAME} | Cek Masalah Bisnis dan Temukan Konsultan` },
  alternates: { canonical: "/" },
};

const STEPS = [
  { title: "Ceritakan masalahmu", text: "Tulis bebas atau pilih keluhan seperti omzet turun, stok menumpuk, atau karyawan keluar." },
  { title: "Agen mengarahkan", text: "Agen Diagnosa mengenali bidangnya, lalu Agen Pengarah memilih konsultan yang cocok." },
  { title: "Konsultasi dengan konsultan", text: "Pilih jadwal, kirim ringkasan masalah, dan bahas solusinya bersama konsultan." },
] as const;

const POPULAR_PROBLEMS = ["omzet-turun", "arus-kas-seret", "stok-menumpuk-atau-sering-kosong", "belum-punya-izin-usaha", "karyawan-sering-keluar", "harga-jual-bingung"];

export default function HomePage() {
  const problems = POPULAR_PROBLEMS.map((slug) => PROBLEMS.find((item) => item.slug === slug)).filter((item) => item !== undefined);

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/"), inLanguage: "id",
            potentialAction: { "@type": "SearchAction", target: `${absoluteUrl("/cari")}?q={search_term_string}`, "query-input": "required name=search_term_string" } },
          { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/"), logo: absoluteUrl("/brand-mark.png") },
        ],
      }} />
      <HomeHero />

      <div className="mx-auto max-w-7xl space-y-20 px-4 pb-20 sm:px-6 min-[1280px]:px-10">
      <HomeServices />

      <ContentStats />

      <section aria-labelledby="cara-kerja" className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/sesi-konsultasi-rapi.jpg" alt="Konsultan bisnis berhijab dan jas formal menjelaskan laporan usaha menggunakan laptop (foto ilustrasi)" width={960} height={640} loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover object-center shadow-xl" />
          <div className="absolute -bottom-5 right-4 rounded-2xl bg-brand px-5 py-4 text-white shadow-xl sm:right-8">
            <p className="font-serif text-3xl font-bold text-[#e9c36e]">3 langkah</p>
            <p className="text-sm text-white/85">dari cerita sampai sesi konsultasi</p>
          </div>
        </div>
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent-strong">Cara kerja</p>
            <h2 id="cara-kerja" className="font-serif text-3xl font-bold sm:text-4xl">Dari masalah sampai solusi, tanpa bingung mulai dari mana</h2>
          </div>
          <ol className="space-y-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span aria-hidden className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand font-serif text-lg font-bold text-[#e9c36e]">{index + 1}</span>
                <div className="space-y-1 pt-0.5">
                  <p className="font-serif text-lg font-bold">{step.title}</p>
                  <p className="text-sm leading-relaxed text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section aria-labelledby="bidang" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="bidang" className="font-serif text-2xl font-bold sm:text-3xl">Masalah apa yang kamu hadapi?</h2>
            <p className="text-sm text-muted">Pilih bidang untuk melihat konsultan yang menanganinya.</p>
          </div>
          <Link href="/cek-masalah" className={buttonVariants({ variant: "secondary", size: "sm" })}>Tidak yakin? Cek Masalah</Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map(({ id, name, description, icon: Icon }) => (
            <li key={id} className="flex">
              <Link href={`/konsultan?bidang=${id}`} className="flex w-full flex-col gap-3 rounded-xl border border-border bg-surface p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-strong"><Icon aria-hidden className="size-5" /></span>
                <span className="font-semibold">{name}</span>
                <span className="text-sm leading-relaxed text-muted">{description}</span>
              </Link>
            </li>
          ))}
        </ul>
        <ul aria-label="Keluhan umum" className="flex flex-wrap gap-2">
          {QUICK_COMPLAINTS.slice(0, 8).map((item) => (
            <li key={item.id}>
              <Link href={`/cek-masalah?q=${encodeURIComponent(item.label)}`} className="inline-flex min-h-9 items-center rounded-full border border-border-strong bg-surface px-3 py-1.5 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{item.label}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="masalah-populer" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="masalah-populer" className="font-serif text-2xl font-bold sm:text-3xl">Masalah bisnis yang sering ditanyakan</h2>
          <Link href="/masalah" className={buttonVariants({ variant: "ghost", size: "sm" })}>Lihat Masalah A-Z</Link>
        </div>
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {problems.map((problem) => (
            <li key={problem.slug} className="flex">
              <Link href={`/masalah/${problem.slug}`} className="flex w-full flex-col gap-1.5 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="text-xs font-medium text-brand-strong">{findCategory(problem.category)?.name}</span>
                <span className="font-semibold">{problem.title}</span>
                <span className="line-clamp-2 text-sm text-muted">{problem.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="konsultan-pilihan" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="konsultan-pilihan" className="font-serif text-2xl font-bold sm:text-3xl">Konsultan pilihan</h2>
          <Link href="/konsultan" className={buttonVariants({ variant: "ghost", size: "sm" })}>Lihat semua konsultan</Link>
        </div>
        <PublicConsultantList />
        <p className="text-xs text-muted">Profil bertanda &quot;Profil contoh&quot; adalah data fiktif untuk mencoba alur. Konsultan sungguhan yang terverifikasi muncul di <Link href="/konsultan" className="underline underline-offset-4">Cari Konsultan</Link>.</p>
      </section>

      <section aria-labelledby="jasa-populer" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="jasa-populer" className="font-serif text-2xl font-bold sm:text-3xl">Jasa siap pesan</h2>
          <Link href="/jasa" className={buttonVariants({ variant: "ghost", size: "sm" })}>Semua jasa</Link>
        </div>
        <FeaturedServices />
      </section>

      <section aria-labelledby="tim-agen" className="space-y-5">
        <div className="max-w-2xl space-y-2">
          <h2 id="tim-agen" className="font-serif text-2xl font-bold sm:text-3xl">Tim agen di balik layanan</h2>
          <p className="text-sm leading-relaxed text-muted">
            Enam agen berbagi tugas: mengobrol awal (CHIKA), mendiagnosa masalah (DIKA), mengarahkan ke konsultan (ARA), mengunci jadwal (JADI), menyusun ringkasan sesi &amp; bukti PDF (LAPA), serta membantu promosi khusus konsultan terverifikasi (PROMA).{" "}
            <Link href="/office" className="font-medium text-brand-strong underline underline-offset-4">Lihat di Kantor Virtual</Link>.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {AGENTS.map((agent) => (
            <li key={agent.id} className="flex"><AgentCard agent={agent} /></li>
          ))}
        </ul>
      </section>

      <Faq />

      <section aria-labelledby="untuk-konsultan" className="relative isolate overflow-hidden rounded-3xl bg-[#0b2342] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(40rem_24rem_at_90%_0%,rgba(201,151,43,0.3),transparent_60%)]" />
        <div className="grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-5">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#e9c36e]">Untuk konsultan</p>
            <h2 id="untuk-konsultan" className="font-serif text-3xl font-bold sm:text-4xl">Kamu konsultan bisnis? Bergabunglah dan jangkau lebih banyak pemilik usaha.</h2>
            <p className="max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">Terima kasus yang sudah diringkas oleh agen, kelola sesi konsultasi dan pesanan jasa, lalu minta Agen Promosi menyusun materi promosi jasamu.</p>
            <Link href="/portal-konsultan" className="inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold text-accent-foreground hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><CalendarCheck aria-hidden className="size-4" /> Buka Portal Konsultan</Link>
          </div>
          <div aria-hidden className="hidden justify-end lg:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/andi-fadli.webp" alt="" width={480} height={600} loading="lazy" className="h-72 w-60 rounded-2xl object-cover object-top shadow-2xl ring-4 ring-white/10" />
          </div>
        </div>
      </section>
      </div>
    </>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { Check, CheckCircle2, ChevronRight, LayoutGrid, MapPin, RotateCcw, Search, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { CATEGORIES, findCategory, type CategoryId } from "@/features/sinara/categories";
import { consultantPhoto } from "@/features/sinara/consultant-card";
import { ConsultantRow } from "@/features/sinara/consultant-row";
import { SORT_LABEL, filterConsultants, type ConsultantSort } from "@/features/sinara/consultant-filter";
import { formatRupiah, type Consultant } from "@/features/sinara/consultants";
import { usePublicConsultants } from "@/features/sinara/public-consultants";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

// Kelas Tailwind harus tertulis utuh agar ikut dibuat saat build.
const TILE_GRADIENT: Record<CategoryId | "all", string> = {
  all: "from-[#0b2342] to-[#12325a]",
  keuangan: "from-[#12325a] to-[#2a5a9c]",
  pemasaran: "from-[#7a4a0c] to-[#a8741a]",
  operasional: "from-[#0e5a46] to-[#17806a]",
  sdm: "from-[#43358a] to-[#6253b8]",
  legalitas: "from-[#5d1f3b] to-[#8d3358]",
  digital: "from-[#0f4c6b] to-[#1b78a0]",
  strategi: "from-[#1c2b49] to-[#3a4e7a]",
};

const PRICE_STEPS = [
  { value: "", label: "Semua tarif" },
  { value: "150000", label: "Sampai Rp150.000" },
  { value: "250000", label: "Sampai Rp250.000" },
  { value: "400000", label: "Sampai Rp400.000" },
] as const;

function AvatarStack({ list }: { list: readonly Consultant[] }) {
  return (
    <span aria-hidden className="flex -space-x-2">
      {list.slice(0, 3).map((consultant) => {
        const src = consultantPhoto(consultant.id, consultant.photoUrl);
        return (
          <span key={consultant.id} className="inline-flex size-7 overflow-hidden rounded-full bg-white/80 ring-2 ring-white/90">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" loading="lazy" className="size-full object-cover object-top" />
            ) : (
              <span className="flex size-full items-center justify-center bg-brand-soft text-[10px] font-bold text-brand">{consultant.name.charAt(0)}</span>
            )}
          </span>
        );
      })}
    </span>
  );
}

function Tile({ id, name, Icon, list, active, onSelect }: {
  id: CategoryId | "all";
  name: string;
  Icon: typeof LayoutGrid;
  list: readonly Consultant[];
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={active}
      onClick={onSelect}
      className={cn(
        "group relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-left text-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        TILE_GRADIENT[id],
        active && "ring-4 ring-accent ring-offset-2 ring-offset-background",
      )}
    >
      <Icon aria-hidden className="absolute -bottom-4 -right-3 size-24 text-white/10 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6" />
      <span aria-hidden className="relative flex size-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
        {active ? <Check className="size-5" /> : <Icon className="size-5" />}
      </span>
      <span className="relative space-y-1.5">
        <span className="block font-serif text-base font-bold leading-tight">{name}</span>
        <span className="flex items-center gap-2 text-xs text-white/85">
          <AvatarStack list={list} />
          {list.length} konsultan
        </span>
      </span>
    </button>
  );
}

export function ConsultantDirectory({ initialCategory = "all" }: { initialCategory?: CategoryId | "all" }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">(initialCategory);
  const [city, setCity] = useState("");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [inPersonOnly, setInPersonOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<ConsultantSort>("rating");
  const { data, error, reload } = usePublicConsultants();
  const all = data?.consultants ?? [];
  const cities = [...new Set(all.map((consultant) => consultant.city))].sort((a, b) => a.localeCompare(b, "id"));
  const results = filterConsultants(all, { query, category, onlineOnly, inPersonOnly, city, maxPriceIdr: maxPrice ? Number(maxPrice) : undefined, sort });
  const activeCategory = category === "all" ? null : findCategory(category);
  const filtered = Boolean(query || city || onlineOnly || inPersonOnly || maxPrice || category !== "all");

  function reset() {
    setQuery("");
    setCity("");
    setOnlineOnly(false);
    setInPersonOnly(false);
    setMaxPrice("");
    setCategory("all");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    document.getElementById("hasil")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }

  if (error) return <Alert tone="error" title="Daftar konsultan belum dapat dimuat">{error} <Button onClick={reload} variant="secondary">Coba lagi</Button></Alert>;
  if (!data) return <p role="status" className="p-6 text-sm text-muted">Memuat daftar konsultan...</p>;

  return (
    <div>
      <section className="relative overflow-hidden bg-[#0b2342] text-white">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60rem_26rem_at_85%_-10%,rgba(201,151,43,0.28),transparent_60%)]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
          <nav aria-label="Jejak halaman" className="text-sm text-white/75">
            <Link href="/" className="hover:text-white hover:underline">Beranda</Link>
            <span aria-hidden className="px-2">/</span>
            <span aria-current="page" className="font-semibold text-white">Cari Konsultan</span>
          </nav>
          <h1 className="mt-5 max-w-3xl font-serif text-4xl font-bold leading-tight sm:text-5xl">
            Temukan konsultan bisnis <span className="text-[#e9c36e]">yang paling tepat</span>
          </h1>
          <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-sm font-medium text-white/90">
            {["Berpengalaman di bidangnya", "Profil diperiksa admin", "Jadwal dan tarif jelas"].map((text) => (
              <li key={text} className="inline-flex items-center gap-2"><CheckCircle2 aria-hidden className="size-5 text-[#e9c36e]" /> {text}</li>
            ))}
          </ul>

          <form role="search" onSubmit={submit} className="mt-8 grid gap-2 rounded-2xl bg-white p-2 text-foreground shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] sm:grid-cols-[14rem_1fr_auto]">
            <div className="relative">
              <label htmlFor="cari-kota" className="sr-only">Kota</label>
              <MapPin aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-brand" />
              <select
                id="cari-kota"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="h-14 w-full appearance-none rounded-xl border-0 bg-surface-muted pl-11 pr-8 text-base font-medium focus-visible:outline-2 focus-visible:outline-focus"
              >
                <option value="">Semua kota</option>
                {cities.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className="relative">
              <label htmlFor="cari-konsultan" className="sr-only">Cari konsultan, bidang, atau kota</label>
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
              <input
                id="cari-konsultan"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nama, bidang, keahlian, atau kota"
                className="h-14 w-full rounded-xl border-0 bg-white pl-11 pr-4 text-base placeholder:text-muted focus-visible:outline-2 focus-visible:outline-focus"
              />
            </div>
            <button type="submit" className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-accent px-8 text-base font-bold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <Search aria-hidden className="size-5" /> Cari
            </button>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 pb-16 pt-10 sm:px-6 lg:px-10">
        <section aria-labelledby="pilih-bidang" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="pilih-bidang" className="font-serif text-2xl font-bold sm:text-3xl">Pilih bidang konsultasi</h2>
              <p className="mt-1 text-sm text-muted">Mulai dari masalah yang sedang kamu hadapi. Klik lagi untuk melihat semua bidang.</p>
            </div>
            <Link href="/cek-masalah" className="inline-flex items-center gap-1 text-sm font-bold text-brand hover:underline lg:hidden">
              Belum tahu bidangnya? Cek Masalah <ChevronRight aria-hidden className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Tile id="all" name="Semua bidang" Icon={LayoutGrid} list={all} active={category === "all"} onSelect={() => setCategory("all")} />
            {CATEGORIES.map((item) => (
              <Tile
                key={item.id}
                id={item.id}
                name={item.name}
                Icon={item.icon}
                list={all.filter((consultant) => consultant.categories.includes(item.id))}
                active={category === item.id}
                onSelect={() => setCategory(category === item.id ? "all" : item.id)}
              />
            ))}
          </div>
        </section>

        <section id="hasil" aria-label="Hasil pencarian konsultan" className="scroll-mt-32 grid gap-8 lg:grid-cols-[18rem_1fr]">
          <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
            <div className="space-y-5 rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold">Saring hasil</h3>
                {filtered ? (
                  <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-focus">
                    <RotateCcw aria-hidden className="size-3.5" /> Atur ulang
                  </button>
                ) : null}
              </div>
              <fieldset className="m-0 min-w-0 space-y-2.5 border-0 p-0">
                <legend className="mb-2 p-0 text-sm font-bold">Format sesi</legend>
                <label className="flex items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={onlineOnly} onChange={(event) => setOnlineOnly(event.target.checked)} className="size-4 accent-[var(--color-brand)]" />
                  Hanya yang online sekarang
                </label>
                <label className="flex items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={inPersonOnly} onChange={(event) => setInPersonOnly(event.target.checked)} className="size-4 accent-[var(--color-brand)]" />
                  Bisa tatap muka
                </label>
              </fieldset>
              <hr className="border-border" />
              <fieldset className="m-0 min-w-0 space-y-2.5 border-0 p-0">
                <legend className="mb-2 p-0 text-sm font-bold">Tarif per sesi</legend>
                {PRICE_STEPS.map((step) => (
                  <label key={step.value} className="flex items-center gap-2.5 text-sm">
                    <input type="radio" name="tarif" value={step.value} checked={maxPrice === step.value} onChange={() => setMaxPrice(step.value)} className="size-4 accent-[var(--color-brand)]" />
                    {step.label}
                  </label>
                ))}
              </fieldset>
            </div>
            <div className="relative hidden overflow-hidden rounded-2xl bg-[#0b2342] p-5 text-white lg:block">
              <Sparkles aria-hidden className="absolute -right-4 -top-4 size-24 text-accent/20" />
              <ShieldCheck aria-hidden className="relative size-7 text-[#e9c36e]" />
              <p className="relative mt-3 font-serif text-lg font-bold leading-snug">Bingung memilih konsultan?</p>
              <p className="relative mt-1.5 text-sm text-white/80">Ceritakan masalahmu, agen kami mengarahkanmu ke bidang yang tepat.</p>
              <Link href="/cek-masalah" className="relative mt-4 inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-bold text-accent-foreground hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Mulai Cek Masalah</Link>
            </div>
          </aside>

          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-bold">{activeCategory ? `Konsultan ${activeCategory.name}` : "Semua konsultan bisnis"}</h2>
                <p role="status" className="text-sm text-muted">
                  {results.length} konsultan{activeCategory ? ` di bidang ${activeCategory.name}` : ""} ditemukan
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm">
                <span className="text-muted">Urutkan</span>
                <Select
                  className="w-48"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as ConsultantSort)}
                  options={(Object.keys(SORT_LABEL) as ConsultantSort[]).map((value) => ({ value, label: SORT_LABEL[value] }))}
                />
              </label>
            </div>

            {results.length > 0 ? (
              <ul className="space-y-4">
                {results.map((consultant) => (
                  <li key={consultant.id}>
                    <ConsultantRow consultant={consultant} category={category === "all" ? null : category} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Belum ada konsultan yang cocok" description="Ubah kata kunci, bidang, atau kota, atau matikan filter di samping." />
            )}

            <p className="text-xs leading-relaxed text-muted">
              <strong>Perlindungan dari konsultan palsu:</strong> Konsultan yang mendaftar wajib melewati pemeriksaan bukti keahlian oleh Admin sebelum berstatus &quot;Terverifikasi&quot; dan bisa dipesan. Jika sesi ditolak atau dibatalkan konsultan, dana kembali penuh; akun yang merugikan pelanggan dapat dilaporkan dan ditangguhkan. Profil bertanda &quot;Profil contoh&quot; adalah data fiktif untuk mencoba alur. {all.length > 0 ? `Tarif mulai dari ${formatRupiah(Math.min(...all.map((consultant) => consultant.priceIdr)))} per sesi.` : null}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

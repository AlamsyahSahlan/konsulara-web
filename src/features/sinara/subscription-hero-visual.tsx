import { BadgeCheck, CheckCheck, Clock3, SendHorizontal, TrendingUp } from "lucide-react";

import { type Consultant } from "@/features/sinara/consultants";
import { ConsultantAvatar } from "@/features/sinara/consultant-card";

const FLOAT = "motion-safe:animate-[float_6s_ease-in-out_infinite]";

// Mockup ponsel berisi percakapan contoh dengan konsultan, dikelilingi kartu info melayang.
export function SubscriptionHeroVisual({ consultants = [] }: { consultants?: readonly Consultant[] }) {
  const team = consultants.slice(0, 4);
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[32rem] select-none">
      <div className="absolute inset-[4%] rounded-[46%_54%_42%_58%/48%_40%_60%_52%] bg-gradient-to-br from-[#4a8cf0] via-[#2d63c8] to-[#173c8c] shadow-[0_30px_80px_-20px_rgba(29,78,216,0.55)]" />
      <div className="absolute inset-[4%] rounded-[46%_54%_42%_58%/48%_40%_60%_52%] bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.28),transparent_45%)]" />
      <div className="absolute right-[10%] top-[8%] size-24 rounded-full border-2 border-white/20" />
      <div className="absolute bottom-[12%] left-[6%] size-16 rounded-full border-2 border-white/15" />

      <div className="absolute left-1/2 top-1/2 w-[50%] -translate-x-1/2 -translate-y-1/2 rounded-[2.4rem] bg-[#0d1b36] p-[0.55rem] shadow-[0_25px_60px_-10px_rgba(5,15,40,0.65)] ring-1 ring-white/10">
        <div className="absolute left-1/2 top-[0.9rem] z-10 h-[0.9rem] w-[34%] -translate-x-1/2 rounded-full bg-[#0d1b36]" />
        <div className="flex aspect-[9/18] flex-col overflow-hidden rounded-[1.95rem] bg-[#f2f5fb]">
          <div className="flex items-center gap-2 bg-brand px-3 pb-2.5 pt-7 text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/rina-kusuma.webp" alt="" className="size-8 rounded-full object-cover object-top ring-2 ring-white/70" />
            <div className="min-w-0 leading-tight">
              <p className="flex items-center gap-1 truncate text-[11px] font-bold">Contoh percakapan <BadgeCheck className="size-3 text-[#e9c36e]" /></p>
              <p className="flex items-center gap-1 text-[9px] text-white/80">Ilustrasi konsultasi keuangan</p>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-2.5 py-3 text-[9.5px] leading-snug">
            <p className="mx-auto rounded-full bg-white px-2 py-0.5 text-[8px] text-muted shadow-sm">Hari ini</p>
            <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-brand px-2.5 py-1.5 text-white shadow-sm">
              Omzet warung saya turun 3 bulan ini. Mulai benahi dari mana ya?
              <span className="mt-0.5 flex justify-end gap-0.5 text-[7.5px] text-white/70">09.12 <CheckCheck className="size-2.5" /></span>
            </div>
            <div className="max-w-[86%] rounded-2xl rounded-bl-md bg-white px-2.5 py-1.5 text-foreground shadow-sm">
              Kita cek 3 hal dulu ya, Bu:
              <ol className="mt-1 list-inside list-decimal space-y-0.5 text-muted">
                <li>Harga pokok tiap menu</li>
                <li>Menu paling laris</li>
                <li>Pelanggan lama yang hilang</li>
              </ol>
            </div>
            <div className="max-w-[86%] rounded-2xl rounded-bl-md bg-white p-2 shadow-sm">
              <p className="mb-1 font-semibold text-foreground">Rencana 30 hari</p>
              <div className="flex h-10 items-end gap-1">
                {[38, 52, 46, 64, 78, 92].map((height, index) => (
                  <span key={height} style={{ height: `${height}%` }} className={index === 5 ? "flex-1 rounded-sm bg-accent" : "flex-1 rounded-sm bg-brand/70"} />
                ))}
              </div>
            </div>
            <div className="flex w-12 items-center justify-center gap-1 rounded-full bg-white px-2 py-2 shadow-sm">
              {[0, 150, 300].map((delay) => (
                <span key={delay} style={{ animationDelay: `${delay}ms` }} className="size-1.5 rounded-full bg-muted motion-safe:animate-bounce" />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-t border-border bg-white px-2.5 py-2">
            <span className="flex-1 rounded-full bg-surface-muted px-2.5 py-1.5 text-[9px] text-muted">Tulis pesan...</span>
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-brand text-white"><SendHorizontal className="size-3" /></span>
          </div>
        </div>
      </div>

      <div className={`absolute left-0 top-[16%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-xl ${FLOAT}`}>
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#e3f8ec] text-[#1f9d55]"><TrendingUp className="size-5" /></span>
        <div className="leading-tight">
          <p className="text-[10px] text-muted">Target omzet</p>
          <p className="text-base font-bold text-foreground">+30%</p>
        </div>
      </div>

      <div className={`absolute right-0 top-[44%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-xl ${FLOAT} [animation-delay:1.5s]`}>
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand"><Clock3 className="size-5" /></span>
        <div className="leading-tight">
          <p className="text-[10px] text-muted">Dibalas di jam kerja</p>
          <p className="text-sm font-bold text-foreground">08.00–20.00</p>
        </div>
      </div>

      <div className={`absolute bottom-[14%] left-0 flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-xl ${FLOAT} [animation-delay:3s]`}>
        <div className="flex -space-x-2">
          {team.map((consultant) => <ConsultantAvatar key={consultant.id} id={consultant.id} name={consultant.name} photoUrl={consultant.photoUrl} size="sm" />)}
        </div>
        <p className="text-[11px] font-semibold leading-tight text-foreground">Konsultasi bisnis<br /><span className="font-normal text-muted">sesuai kebutuhanmu</span></p>
      </div>
    </div>
  );
}

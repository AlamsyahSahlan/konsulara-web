"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Bell, ChevronDown, ClipboardList, Menu, Search, ShoppingCart } from "lucide-react";

import { Brand } from "@/components/brand";
import { Modal } from "@/components/ui/modal";
import { useAuth, type AuthUser } from "@/features/platform/auth-context";
import { cartCount, getCartLines, getServerCartLines, subscribeCart } from "@/features/sinara/cart";
import { CATEGORIES } from "@/features/sinara/categories";
import { cn } from "@/lib/cn";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export const INFO_MENU = [
  { href: "/cek-masalah", label: "Cek Masalah" },
  { href: "/masalah", label: "Masalah A-Z" },
  { href: "/artikel", label: "Artikel Bisnis" },
  { href: "/komunitas", label: "Komunitas" },
  { href: "/tentang", label: "Tentang Konsulara" },
] as const;

export const MAIN_MENU = [
  { href: "/konsultan", label: "Cari Konsultan" },
  { href: "/chat", label: "Chat Konsultan" },
  { href: "/langganan", label: "Langganan" },
  { href: "/toko", label: "Konsulara Toko" },
  { href: "/office", label: "Kantor Virtual" },
] as const;

function Dropdown({ label, children, panelClassName, button }: { label: string; children: (close: () => void) => ReactNode; panelClassName?: string; button: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen((value) => !value)} className={cn("rounded-full", FOCUS)}>
        {button}
      </button>
      {open ? (
        <div id={id} className={cn("absolute z-50 pt-2", panelClassName ?? "left-0")}>
          <div className="min-w-56 overflow-hidden rounded-xl border border-border bg-surface py-1.5 text-foreground shadow-lg">
            <ul>{children(() => setOpen(false))}</ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const itemClass = "block w-full px-5 py-2.5 text-left text-sm font-medium hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-none";

function SearchBox({ className }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(event) => {
        event.preventDefault();
        const text = query.trim();
        if (!text) return;
        router.push(`/cari?q=${encodeURIComponent(text)}`);
      }}
    >
      <label htmlFor="cari-situs" className="sr-only">Cari di Konsulara</label>
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        id="cari-situs"
        type="search"
        value={query}
        maxLength={80}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Cari di Konsulara"
        className="h-10 w-full rounded-full border border-transparent bg-surface-muted pl-10 pr-4 text-sm placeholder:text-muted focus-visible:border-brand focus-visible:bg-white focus-visible:outline-none"
      />
    </form>
  );
}

function activityLink(user: AuthUser | null): { href: string; label: string } {
  if (!user) return { href: "/janji", label: "Aktivitas Saya" };
  if (user.role === "admin") return { href: "/admin", label: "Dashboard Admin" };
  if (user.role === "konsultan") return { href: "/portal-konsultan", label: "Portal Konsultan" };
  return { href: "/janji", label: "Aktivitas Saya" };
}

function useCartBadgeCount(): number {
  const lines = useSyncExternalStore(subscribeCart, getCartLines, getServerCartLines);
  return cartCount(lines);
}

function CartButton() {
  const count = useCartBadgeCount();
  return (
    <Link
      href="/toko/keranjang"
      aria-label={count > 0 ? `Keranjang belanja, ${count} barang` : "Keranjang belanja"}
      title="Keranjang belanja"
      className={cn("relative inline-flex size-10 items-center justify-center rounded-full hover:bg-brand-soft", FOCUS)}
    >
      <ShoppingCart aria-hidden className="size-5" />
      {count > 0 ? (
        <span aria-hidden className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-accent-foreground">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}

function UserArea() {
  const { user, unread, loading, logout } = useAuth();
  const router = useRouter();
  const activity = activityLink(user);

  if (loading) return <div aria-hidden className="h-10 w-32 rounded-full bg-surface-muted" />;
  return (
    <div className="flex items-center gap-1.5 xl:gap-2">
      {user?.role !== "admin" ? <CartButton /> : null}
      {user ? (
        <Link href={activity.href} aria-label={activity.label} title={activity.label} className={cn("inline-flex h-10 items-center gap-2 rounded-full px-2.5 text-sm font-semibold hover:bg-brand-soft", FOCUS)}>
          <ClipboardList aria-hidden className="size-5" />
          <span className="hidden min-[1600px]:inline">{activity.label}</span>
        </Link>
      ) : null}
      {user ? (
        <Link href="/notifikasi" aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"} className={cn("relative inline-flex size-10 items-center justify-center rounded-full hover:bg-brand-soft", FOCUS)}>
          <Bell aria-hidden className="size-5" />
          {unread > 0 ? <span aria-hidden className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-accent-foreground">{unread > 99 ? "99+" : unread}</span> : null}
        </Link>
      ) : null}
      {user ? (
        <Dropdown
          label="Menu akun"
          panelClassName="right-0"
          button={
            <span className="inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-white pl-1.5 pr-3 text-sm font-semibold hover:bg-brand-soft">
              <span aria-hidden className="inline-flex size-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{user.name.charAt(0).toUpperCase()}</span>
              <span className="max-w-24 truncate">{user.name.split(" ")[0]}</span>
              <ChevronDown aria-hidden className="size-4 text-muted" />
            </span>
          }
        >
          {(close) => (
            <>
              <li><Link href="/akun" onClick={close} className={itemClass}>Akun Saya</Link></li>
              <li><Link href="/konsultasi" onClick={close} className={cn(itemClass, "border-t border-border")}>Ruang Chat</Link></li>
              {user.role === "admin" ? <li><Link href="/portal-konsultan" onClick={close} className={cn(itemClass, "border-t border-border")}>Mode Operator</Link></li> : null}
              <li>
                <button type="button" className={cn(itemClass, "border-t border-border")} onClick={async () => { close(); await logout(); router.replace("/"); }}>Keluar</button>
              </li>
            </>
          )}
        </Dropdown>
      ) : (
        <div className="flex items-center gap-1 xl:gap-1.5">
          <Link href="/masuk" className={cn("inline-flex h-9 items-center rounded-full px-2.5 text-[13px] font-semibold hover:bg-brand-soft xl:h-10 xl:px-3.5 xl:text-sm", FOCUS)}>Masuk</Link>
          <Link href="/daftar" className={cn("inline-flex h-9 items-center rounded-full bg-accent px-3 text-[13px] font-bold text-accent-foreground shadow-sm hover:bg-accent-hover xl:h-10 xl:px-5 xl:text-sm", FOCUS)}>Daftar Gratis</Link>
        </div>
      )}
    </div>
  );
}

function MobileMenu({ onNavigate }: { onNavigate: () => void }) {
  const { user, unread, logout } = useAuth();
  const cartTotal = useCartBadgeCount();
  const router = useRouter();
  const pathname = usePathname();
  const activity = activityLink(user);
  const link = "block rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-brand-soft";
  const all: { href: string; label: string }[] = [...INFO_MENU, ...MAIN_MENU];
  return (
    <div className="flex flex-col gap-1">
      <MobileSearch onDone={onNavigate} />
      {user ? <Link href={activity.href} onClick={onNavigate} className={cn(link, "bg-accent-soft text-accent-strong")}>{activity.label}</Link> : null}
      {user?.role !== "admin" ? (
        <Link href="/toko/keranjang" onClick={onNavigate} className={link}>
          Keranjang Belanja{cartTotal > 0 ? ` (${cartTotal} barang)` : ""}
        </Link>
      ) : null}
      {all.map((item) => (
        <Link key={item.href} href={item.href} onClick={onNavigate} aria-current={pathname === item.href ? "page" : undefined} className={cn(link, pathname === item.href && "bg-brand-soft text-brand")}>{item.label}</Link>
      ))}
      <hr className="my-2 border-border" />
      {user ? (
        <>
          <Link href="/notifikasi" onClick={onNavigate} className={link}>Notifikasi{unread > 0 ? ` (${unread} belum dibaca)` : ""}</Link>
          <Link href="/konsultasi" onClick={onNavigate} className={link}>Ruang Chat</Link>
          <Link href="/akun" onClick={onNavigate} className={link}>Akun Saya</Link>
          {user.role === "admin" ? <Link href="/portal-konsultan" onClick={onNavigate} className={link}>Mode Operator</Link> : null}
          <button type="button" className={cn(link, "text-left")} onClick={async () => { onNavigate(); await logout(); router.replace("/"); }}>Keluar</button>
        </>
      ) : (
        <>
          <Link href="/masuk" onClick={onNavigate} className={link}>Masuk</Link>
          <Link href="/daftar" onClick={onNavigate} className={cn(link, "bg-accent text-center font-bold text-accent-foreground hover:bg-accent-hover")}>Daftar Gratis</Link>
          <Link href="/portal-konsultan" onClick={onNavigate} className={link}>Untuk Konsultan</Link>
        </>
      )}
    </div>
  );
}

function MobileSearch({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  return (
    <form role="search" className="mb-2" onSubmit={(event) => { event.preventDefault(); const text = query.trim(); if (!text) return; onDone(); router.push(`/cari?q=${encodeURIComponent(text)}`); }}>
      <label htmlFor="cari-situs-menu" className="sr-only">Cari di Konsulara</label>
      <input id="cari-situs-menu" type="search" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} placeholder="Cari di Konsulara" className="h-11 w-full rounded-full border border-border-strong px-4 text-sm focus-visible:outline-2 focus-visible:outline-focus" />
    </form>
  );
}

// Header putih bersih: logo, menu utama dengan dropdown Info Bisnis, kotak cari, Aktivitas Saya, dan akun.
export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const pathname = usePathname();
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-50 overflow-x-clip whitespace-nowrap border-b border-border bg-white/95 backdrop-blur">
      <div className={cn("mx-auto flex h-[4.5rem] max-w-[96rem] items-center gap-1.5 px-4 sm:px-5 xl:gap-3 xl:px-6", "min-[1440px]:px-8")}>
        <Link href="/" aria-label="Konsulara, ke beranda" className={cn("shrink-0 rounded-lg", FOCUS)}><Brand /></Link>
        <nav aria-label="Navigasi utama" className={cn("ml-1 hidden items-center gap-0", "min-[1180px]:flex xl:ml-3 xl:gap-0.5")}>
          <Dropdown label="Info Bisnis" button={<span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-2 text-[13px] font-semibold hover:bg-brand-soft min-[1340px]:px-3 min-[1340px]:text-sm", INFO_MENU.some((item) => active(item.href)) && "bg-brand-soft text-brand")}>Info Bisnis <ChevronDown aria-hidden className="size-3.5" /></span>}>
            {(close) => INFO_MENU.map((item, index) => (
              <li key={item.href}><Link href={item.href} onClick={close} className={cn(itemClass, index > 0 && "border-t border-border")}>{item.label}</Link></li>
            ))}
          </Dropdown>
          {MAIN_MENU.map((item) => (
            <Link key={item.href} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={cn("rounded-full px-2 py-2 text-[13px] font-semibold hover:bg-brand-soft aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand min-[1340px]:px-3 min-[1340px]:text-sm", FOCUS)}>{item.label}</Link>
          ))}
        </nav>
        <div className={cn("ml-auto hidden items-center gap-1 xl:gap-2.5", "min-[1180px]:flex")}>
          <SearchBox className="hidden w-40 min-[1340px]:block min-[1600px]:w-56" />
          <Link href="/cari" aria-label="Buka halaman pencarian" title="Cari" className={cn("inline-flex size-10 items-center justify-center rounded-full hover:bg-brand-soft min-[1340px]:hidden", FOCUS)}>
            <Search aria-hidden className="size-5" />
          </Link>
          <UserArea />
        </div>
        <div className="ml-auto flex items-center gap-1.5 min-[1180px]:hidden">
          <Link href="/cari" aria-label="Buka halaman pencarian" title="Cari" className={cn("inline-flex size-10 items-center justify-center rounded-full hover:bg-brand-soft", FOCUS)}>
            <Search aria-hidden className="size-5" />
          </Link>
          <CartButton />
          <button
            type="button"
            className={cn("inline-flex h-10 items-center gap-2 rounded-full border border-border-strong px-3.5 text-sm font-bold", FOCUS)}
            aria-label="Buka menu navigasi"
            aria-haspopup="dialog"
            aria-controls={menuId}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu aria-hidden className="size-5" /> Menu
          </button>
        </div>
      </div>
      <nav aria-label="Bidang masalah" className="bg-brand text-white">
        <ul className="no-scrollbar mx-auto flex max-w-[96rem] items-center gap-0.5 overflow-x-auto px-4 sm:px-6 lg:justify-center lg:gap-1 min-[1440px]:px-8">
          {CATEGORIES.map((category) => (
            <li key={category.id}>
              <Link href={`/artikel?bidang=${category.id}`} className="block px-2.5 py-2 text-xs font-medium text-white/90 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white sm:text-[13px] xl:px-3 xl:py-2.5 xl:text-sm">{category.name}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <Modal id={menuId} open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu navigasi" placement="left">
        <nav aria-label="Navigasi menu samping"><MobileMenu onNavigate={() => setMenuOpen(false)} /></nav>
      </Modal>
    </header>
  );
}

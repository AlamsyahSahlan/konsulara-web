import {
  ClipboardCheck, MessageCircle, MessagesSquare, Newspaper,
  Package, Store, Stethoscope, UserRoundSearch, type LucideIcon,
} from "lucide-react";

export type PublicNavItem = { href: string; label: string; icon: LucideIcon };

// Menu utama situs publik Konsulara (padanan menu Alodokter: cek gejala, chat dokter, cari dokter, penyakit A-Z, artikel, komunitas, toko).
export const PUBLIC_NAV_ITEMS: readonly PublicNavItem[] = [
  { href: "/cek-masalah", label: "Cek Masalah", icon: ClipboardCheck },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/konsultan", label: "Cari Konsultan", icon: UserRoundSearch },
  { href: "/masalah", label: "Masalah A-Z", icon: Stethoscope },
  { href: "/artikel", label: "Artikel", icon: Newspaper },
  { href: "/komunitas", label: "Komunitas", icon: MessagesSquare },
  { href: "/jasa", label: "Jasa", icon: Package },
  { href: "/toko", label: "Toko", icon: Store },
];

export const PUBLIC_INFO_ITEMS: readonly { href: string; label: string }[] = [
  { href: "/tentang", label: "Tentang Kami" },
  { href: "/privasi", label: "Kebijakan Privasi" },
  { href: "/syarat", label: "Syarat Layanan" },
];

export function isPublicNavActive(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

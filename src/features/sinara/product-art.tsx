import type { CSSProperties, ReactNode } from "react";

import type { ProductCategoryId, ProductItem } from "@/features/sinara/products";
import { cn } from "@/lib/cn";

type Palette = { from: string; to: string; ink: string };

// Warna ikon dan latar per kategori buku.
export const PRODUCT_PALETTE: Record<ProductCategoryId, Palette> = {
  memulai: { from: "#e9eef7", to: "#d0dcef", ink: "#12325a" },
  keuangan: { from: "#eaf5ee", to: "#cfe6da", ink: "#176a40" },
  pemasaran: { from: "#fcece6", to: "#f6d5c9", ink: "#b0472a" },
  konsultasi: { from: "#f1e9f6", to: "#e2d1ec", ink: "#4a3f8f" },
};

type Theme = { cover: string; accent: string; bgFrom: string; bgTo: string };

const THEMES: readonly Theme[] = [
  { cover: "#12325a", accent: "#e0a82e", bgFrom: "#eef2f8", bgTo: "#d5e0f0" },
  { cover: "#176a40", accent: "#f2d98d", bgFrom: "#eef7f1", bgTo: "#d3e8da" },
  { cover: "#7b2d3b", accent: "#f0c56a", bgFrom: "#faf0f1", bgTo: "#ecd3d7" },
  { cover: "#1d6a80", accent: "#ff9f5a", bgFrom: "#eaf5f8", bgTo: "#cbe4ec" },
  { cover: "#2b2f36", accent: "#ffd166", bgFrom: "#f1f2f4", bgTo: "#d9dce2" },
  { cover: "#3b3f8f", accent: "#ff9bb3", bgFrom: "#eff0fa", bgTo: "#d6d8f0" },
];

function themeOf(id: string): Theme {
  return THEMES[[...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % THEMES.length];
}

// Memecah teks per baris berdasarkan jumlah huruf; berlebih dipotong dengan tanda titik tiga.
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, Math.max(1, maxChars - 1))}...`;
  return kept;
}

function Motif({ category, accent }: { category: ProductCategoryId; accent: string }) {
  switch (category) {
    case "memulai":
      return (
        <g fill={accent}>
          <rect x="88" y="46" width="9" height="10" rx="1.5" opacity="0.7" />
          <rect x="100" y="39" width="9" height="17" rx="1.5" opacity="0.85" />
          <rect x="112" y="31" width="9" height="25" rx="1.5" />
          <path d="M88 33L103 22L108 27L123 17" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "keuangan":
      return (
        <g>
          {[0, 1, 2].map((index) => (
            <g key={index}>
              <ellipse cx="105" cy={50 - index * 7} rx="15" ry="5" fill={accent} />
              <ellipse cx="105" cy={47 - index * 7} rx="15" ry="5" fill={accent} stroke="#000000" strokeOpacity="0.18" />
            </g>
          ))}
          <path d="M82 28L96 20L102 26L118 14" fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
        </g>
      );
    case "pemasaran":
      return (
        <g fill={accent}>
          <path d="M88 34L112 22V54L88 42Z" />
          <rect x="82" y="33" width="9" height="10" rx="2" />
          <path d="M92 44L97 56H103L99 45Z" opacity="0.8" />
          <path d="M118 31Q125 38 118 45M122 26Q132 38 122 50" fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "konsultasi":
      return (
        <g>
          <path d="M80 24H108A5 5 0 0 1 113 29V43A5 5 0 0 1 108 48H94L86 55V48H80A5 5 0 0 1 75 43V29A5 5 0 0 1 80 24Z" fill={accent} transform="translate(2 -2)" />
          <path d="M104 36H128A5 5 0 0 1 133 41V53A5 5 0 0 1 128 58H123V64L114 58H104A5 5 0 0 1 99 53V41A5 5 0 0 1 104 36Z" fill="#ffffff" opacity="0.92" transform="translate(-2 -2)" />
          <g fill={accent}><circle cx="108" cy="46" r="2" /><circle cx="116" cy="46" r="2" /><circle cx="124" cy="46" r="2" /></g>
        </g>
      );
  }
}

function Cover({ product, theme }: { product: ProductItem; theme: Theme }) {
  const [rawMain, ...rest] = product.title.split(":");
  const main = rawMain.trim();
  const sub = rest.join(":").trim();
  const size = main.length <= 18 ? 11 : main.length <= 34 ? 9.5 : 8.5;
  const mainLines = wrap(main, Math.floor(64 / (size * 0.58)), sub ? 4 : 5);
  const lineHeight = size * 1.2;
  const firstY = sub ? 70 : 66;
  const subStart = firstY + (mainLines.length - 1) * lineHeight + 10;
  const subRoom = Math.max(0, Math.min(3, Math.floor((105 - subStart) / 6.8) + 1));
  const subLines = sub && subRoom > 0 ? wrap(sub, 25, subRoom) : [];
  const gradientId = `gloss-${product.id}`;

  return (
    <g>
      <ellipse cx="102" cy="129" rx="52" ry="5.5" fill="#0f172a" opacity="0.18" />
      <rect x="66" y="16" width="76" height="110" rx="2" fill="#f4efe6" stroke="#d9d0c0" />
      {[22, 28, 34].map((y) => <line key={y} x1="141" y1={y} x2="144" y2={y} stroke="#cfc5b3" />)}
      <rect x="62" y="12" width="78" height="112" rx="2.5" fill={theme.cover} />
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <rect x="62" y="12" width="78" height="112" rx="2.5" fill={`url(#${gradientId})`} />
      <rect x="62" y="12" width="7" height="112" rx="2.5" fill="#000000" opacity="0.22" />
      <line x1="69.5" y1="12" x2="69.5" y2="124" stroke="#ffffff" strokeOpacity="0.25" />
      <rect x="75" y="13" width="60" height="2" fill={theme.accent} opacity="0.9" />
      <Motif category={product.category} accent={theme.accent} />
      <g fontFamily="Georgia, 'Times New Roman', serif" textAnchor="middle">
        {mainLines.map((line, index) => (
          <text key={index} x="105" y={firstY + index * lineHeight} fontSize={size} fontWeight="700" fill="#ffffff">{line}</text>
        ))}
        {subLines.map((line, index) => (
          <text key={index} x="105" y={subStart + index * 6.8} fontSize="5.4" fill={theme.accent}>{line}</text>
        ))}
      </g>
      <rect x="76" y="108" width="58" height="0.8" fill={theme.accent} opacity="0.7" />
      <text x="105" y="117" textAnchor="middle" fontSize="4.6" letterSpacing="1.4" fontWeight="700" fill={theme.accent} fontFamily="sans-serif">KONSULARA</text>
    </g>
  );
}

// Foto sampul unggahan admin dipakai bila ada. Tanpa foto, sampul dibuat dari judul buku dalam gaya foto toko buku:
// latar lembut, meja, bayangan, dan buku berdiri dengan punggung dan sisi halaman.
export function ProductArt({ product, className }: { product: ProductItem; className?: string }) {
  if (product.photoUrl) {
    return (
      <div aria-hidden className={cn("relative aspect-[4/3] overflow-hidden bg-surface-muted", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={product.photoUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      </div>
    );
  }
  const theme = themeOf(product.id);
  const style: CSSProperties = { background: `linear-gradient(160deg, ${theme.bgFrom}, ${theme.bgTo})` };
  const scene: ReactNode = <Cover product={product} theme={theme} />;
  return (
    <div aria-hidden className={cn("relative aspect-[4/3] overflow-hidden", className)} style={style}>
      <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <ellipse cx="40" cy="20" rx="70" ry="46" fill="#ffffff" opacity="0.4" />
        <rect x="0" y="122" width="200" height="28" fill={theme.cover} opacity="0.12" />
        <rect x="0" y="122" width="200" height="1.5" fill="#ffffff" opacity="0.6" />
        {scene}
      </svg>
    </div>
  );
}

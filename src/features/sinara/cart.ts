import { PRODUCT_CART_LIMIT, PRODUCT_QTY_MAX, quoteOrder, type ProductCatalog, type Quote } from "@/features/sinara/products";

// Isi keranjang hanya berupa ID produk dan jumlah. Harga dan judul selalu dibaca dari katalog, bukan dari penyimpanan peramban.
export const CART_STORAGE_KEY = "konsulara-keranjang-produk";

export type CartLine = { id: string; qty: number };
export type CartAddResult = "added" | "increased" | "max" | "full";

const EMPTY: readonly CartLine[] = [];
const listeners = new Set<() => void>();
let memory: string | null = null;
let cache: { raw: string | null; lines: readonly CartLine[] } = { raw: null, lines: EMPTY };

export function parseCart(raw: string | null): readonly CartLine[] {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;
    const seen = new Set<string>();
    const lines: CartLine[] = [];
    for (const entry of value) {
      if (typeof entry !== "object" || entry === null) continue;
      const { id, qty } = entry as { id?: unknown; qty?: unknown };
      if (typeof id !== "string" || id.length > 80 || typeof qty !== "number" || !Number.isInteger(qty) || seen.has(id)) continue;
      seen.add(id);
      lines.push({ id, qty: Math.min(Math.max(qty, 1), PRODUCT_QTY_MAX) });
    }
    return lines.slice(0, PRODUCT_CART_LIMIT);
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY);
  } catch {
    return memory;
  }
}

export function getCartLines(): readonly CartLine[] {
  const raw = readRaw();
  if (raw === cache.raw) return cache.lines;
  cache = { raw, lines: parseCart(raw) };
  return cache.lines;
}

export function getServerCartLines(): readonly CartLine[] {
  return EMPTY;
}

function write(lines: readonly CartLine[]): void {
  const raw = lines.length ? JSON.stringify(lines) : null;
  memory = raw;
  try {
    if (raw) window.localStorage.setItem(CART_STORAGE_KEY, raw);
    else window.localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Penyimpanan peramban tidak tersedia: keranjang bertahan di memori sampai halaman dimuat ulang.
  }
  for (const listener of listeners) listener();
}

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function addToCart(id: string, qty = 1): CartAddResult {
  const current = getCartLines();
  const existing = current.find((line) => line.id === id);
  if (existing) {
    if (existing.qty >= PRODUCT_QTY_MAX) return "max";
    write(current.map((line) => (line.id === id ? { id, qty: Math.min(line.qty + qty, PRODUCT_QTY_MAX) } : line)));
    return "increased";
  }
  if (current.length >= PRODUCT_CART_LIMIT) return "full";
  write([...current, { id, qty: Math.min(Math.max(qty, 1), PRODUCT_QTY_MAX) }]);
  return "added";
}

export function setCartQty(id: string, qty: number): void {
  const next = Math.min(Math.max(Math.trunc(qty), 0), PRODUCT_QTY_MAX);
  write(next === 0 ? getCartLines().filter((line) => line.id !== id) : getCartLines().map((line) => (line.id === id ? { id, qty: next } : line)));
}

export function removeFromCart(id: string): void {
  write(getCartLines().filter((line) => line.id !== id));
}

export function clearCart(): void {
  write([]);
}

export function cartQuote(lines: readonly CartLine[], find: ProductCatalog): Quote {
  return quoteOrder(lines.map((line) => ({ productId: line.id, qty: line.qty })), find);
}

export function cartCount(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

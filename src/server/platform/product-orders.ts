import "server-only";
import { z } from "zod";

import {
  PRODUCT_CART_LIMIT, PRODUCT_QTY_MAX, canTransitionProductOrder, quoteOrder, validateProductOrder,
  type DigitalFile, type ProductKind, type ProductOrderStatus,
} from "@/features/sinara/products";
import { apiLimiter } from "@/server/http/rate-limit";
import { getByOwner } from "@/server/platform/consultants";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { releaseProductEscrow } from "@/server/platform/escrow";
import { conflict, forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { cancelUnpaidInvoice, createInvoice, expireStale, invoiceFor, refundInvoice, type InvoiceView } from "@/server/platform/invoices";
import { notify } from "@/server/platform/notify";
import { getProduct } from "@/server/platform/shop-products";
import { hasActiveSubscription, SUBSCRIPTION_SHOP_DISCOUNT } from "@/server/platform/subscriptions";
import type { SessionUser } from "@/server/platform/auth";
import { requireAdminReason } from "@/server/platform/admin-policy";

type OrderRow = {
  id: string; user_id: string; contact_name: string; phone: string; address: string; has_physical: number; subtotal_idr: number; shipping_idr: number;
  total_idr: number; status: ProductOrderStatus; tracking: string | null; created_at: string;
};
type ItemRow = { order_id: string; product_id: string; title: string; kind: ProductKind; qty: number; unit_price_idr: number };

export type ProductOrderView = {
  id: string; contactName: string; phone: string; address: string; hasPhysical: boolean; subtotalIdr: number; shippingIdr: number; totalIdr: number;
  status: ProductOrderStatus; tracking: string | null; createdAt: string;
  items: { productId: string; title: string; kind: ProductKind; qty: number; unitPriceIdr: number }[];
  downloads: DigitalFile[];
  invoice: InvoiceView | null;
};

export const productOrderCreateSchema = z.strictObject({
  items: z.array(z.strictObject({ productId: z.string().min(1).max(80), qty: z.number().int().min(1).max(PRODUCT_QTY_MAX) })).min(1).max(PRODUCT_CART_LIMIT),
  contactName: z.string().max(100),
  phone: z.string().max(30),
  address: z.string().max(400),
});

export const productOrderActionSchema = z.strictObject({
  action: z.enum(["cancel", "ship", "complete"]),
  tracking: z.string().trim().max(60, "Nomor resi maksimal 60 karakter.").optional(),
  reason: z.string().trim().max(300, "Alasan maksimal 300 karakter.").optional(),
});

const PAID_STATES: readonly ProductOrderStatus[] = ["diproses", "dikirim", "selesai"];

function itemsOf(orderId: string): ItemRow[] {
  return rows<ItemRow>(getDb().prepare("SELECT * FROM product_order_items WHERE order_id=? ORDER BY rowid").all(orderId));
}

export function downloadsOf(status: ProductOrderStatus, items: readonly { productId: string }[]): DigitalFile[] {
  if (!PAID_STATES.includes(status)) return [];
  const files = new Map<string, DigitalFile>();
  for (const item of items) for (const file of getProduct(item.productId, true)?.files ?? []) files.set(file.slug, file);
  return [...files.values()];
}

function toView(value: OrderRow): ProductOrderView {
  const items = itemsOf(value.id).map((item) => ({ productId: item.product_id, title: item.title, kind: item.kind, qty: item.qty, unitPriceIdr: item.unit_price_idr }));
  return {
    id: value.id, contactName: value.contact_name, phone: value.phone, address: value.address, hasPhysical: value.has_physical === 1, subtotalIdr: value.subtotal_idr,
    shippingIdr: value.shipping_idr, totalIdr: value.total_idr, status: value.status, tracking: value.tracking, createdAt: value.created_at, items,
    downloads: downloadsOf(value.status, items), invoice: invoiceFor("product", value.id),
  };
}

export function createProductOrder(user: SessionUser, input: z.infer<typeof productOrderCreateSchema>, now = new Date()): ProductOrderView {
  if (user.role === "admin") throw forbidden("Akun admin tidak dapat berbelanja.");
  try { apiLimiter.consume(`product-order:${user.id}`, 10, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak pesanan dalam satu jam. Coba lagi nanti.", 600); }
  expireStale(now);
  const find = (productId: string) => getProduct(productId);
  const problem = validateProductOrder(input.items, input, find);
  if (problem) throw invalid(problem);
  const quote = quoteOrder(input.items, find);
  const ownConsultant = user.role === "konsultan" ? getByOwner(user.id) : undefined;
  if (ownConsultant && quote.lines.some((line) => line.product.consultantId === ownConsultant.id)) {
    throw forbidden("Kamu tidak dapat membeli buku atau modul karyamu sendiri.");
  }
  const memberDiscount = hasActiveSubscription(user.id, now) ? Math.round(quote.subtotalIdr * SUBSCRIPTION_SHOP_DISCOUNT) : 0;
  const discountedSubtotal = Math.max(0, quote.subtotalIdr - memberDiscount);
  const finalTotal = discountedSubtotal + quote.shippingIdr;
  const id = newId();
  const baseDesc = `Toko: ${quote.lines.map((line) => `${line.product.title}${line.qty > 1 ? ` x${line.qty}` : ""}`).join(", ")}`;
  const description = (memberDiscount > 0 ? `${baseDesc} (Diskon 10% Konsulara Plus)` : baseDesc).slice(0, 240);
  transaction((db) => {
    for (const line of quote.lines) {
      if (!getProduct(line.product.id)) throw conflict("Produk baru saja disembunyikan atau dihapus. Muat ulang keranjang sebelum memesan.");
    }
    db.prepare("INSERT INTO product_orders (id,user_id,contact_name,phone,address,has_physical,subtotal_idr,shipping_idr,total_idr,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'menunggu_pembayaran',?,?)")
      .run(id, user.id, input.contactName.trim(), input.phone.trim(), quote.hasPhysical ? input.address.trim() : "", quote.hasPhysical ? 1 : 0, discountedSubtotal, quote.shippingIdr, finalTotal, now.toISOString(), now.toISOString());
    const insert = db.prepare("INSERT INTO product_order_items (order_id,product_id,title,kind,qty,unit_price_idr) VALUES (?,?,?,?,?,?)");
    for (const line of quote.lines) insert.run(id, line.product.id, line.product.title, line.product.kind, line.qty, line.product.priceIdr);
    createInvoice(db, { userId: user.id, kind: "product", refId: id, amountIdr: finalTotal, description }, now);
    audit(user.id, "product-order.create", id, String(finalTotal));
  });
  return toView(row<OrderRow>(getDb().prepare("SELECT * FROM product_orders WHERE id=?").get(id))!);
}

export function listMyProductOrders(user: SessionUser): ProductOrderView[] {
  expireStale();
  return rows<OrderRow>(getDb().prepare("SELECT * FROM product_orders WHERE user_id=? ORDER BY created_at DESC, rowid DESC").all(user.id)).map(toView);
}

// Pesanan berisi barang fisik yang sudah dibayar ditangani admin sebagai operator toko.
export function listProductOrdersForOperator(user: SessionUser): ProductOrderView[] {
  expireStale();
  if (user.role !== "admin") return [];
  return rows<OrderRow>(getDb().prepare("SELECT * FROM product_orders WHERE has_physical=1 AND status NOT IN ('menunggu_pembayaran','kedaluwarsa') ORDER BY created_at DESC, rowid DESC").all()).map(toView);
}

export function actOnProductOrder(user: SessionUser, id: string, input: z.infer<typeof productOrderActionSchema>): ProductOrderView {
  expireStale();
  const found = row<OrderRow>(getDb().prepare("SELECT * FROM product_orders WHERE id=?").get(id));
  if (!found) throw notFound("Pesanan");
  const isCustomer = found.user_id === user.id;
  const isOperator = user.role === "admin";
  const reason = input.reason?.trim() || undefined;
  const tracking = input.tracking?.trim() || undefined;
  const target: Record<typeof input.action, ProductOrderStatus> = { cancel: "dibatalkan", ship: "dikirim", complete: "selesai" };
  const to = target[input.action];
  const allowed = input.action === "ship" ? isOperator : isCustomer || isOperator;
  if (!allowed) throw forbidden("Tindakan ini tidak tersedia untukmu.");
  if (isOperator && input.action === "cancel") requireAdminReason(reason);
  if (!canTransitionProductOrder(found.status, to) || (input.action === "complete" && found.status !== "dikirim")) {
    throw conflict(`Pesanan berstatus "${found.status}" tidak dapat diubah dengan tindakan ini.`);
  }
  if (input.action === "cancel" && !isCustomer && !reason) throw invalid("Tulis alasan singkat agar pembeli mengerti.");
  transaction((db) => {
    db.prepare("UPDATE product_orders SET status=?, tracking=COALESCE(?, tracking), updated_at=? WHERE id=?").run(to, input.action === "ship" ? tracking ?? null : null, nowIso(), id);
    audit(user.id, `product-order.${input.action}`, id, reason ?? tracking);
    if (input.action === "complete") {
      releaseProductEscrow(db, id);
    } else if (input.action === "cancel") {
      if (found.status === "menunggu_pembayaran") cancelUnpaidInvoice(db, "product", id);
      else refundInvoice(db, "product", id, found.user_id, isCustomer ? "Pesanan dibatalkan sebelum dikirim." : "Toko membatalkan pesanan.");
    }
  });
  if (!isCustomer) {
    const messages: Record<typeof input.action, [string, string]> = {
      ship: ["Pesanan dikirim", `Pesananmu sudah dikirim${tracking ? ` dengan nomor resi ${tracking}` : ""}.`],
      complete: ["Pesanan selesai", "Pesananmu ditandai selesai."],
      cancel: ["Pesanan dibatalkan", `Pesananmu dibatalkan toko. Alasan: ${reason}. Dana dikembalikan (simulasi).`],
    };
    notify({ userId: found.user_id, event: `product-order.${input.action}`, title: messages[input.action][0], body: messages[input.action][1], link: "/janji", whatsapp: true });
  }
  return toView(row<OrderRow>(getDb().prepare("SELECT * FROM product_orders WHERE id=?").get(id))!);
}

// Berkas digital hanya dapat diunduh pemilik pesanan (atau admin) setelah pesanan dibayar.
export function authorizeDownload(user: SessionUser, orderId: string, slug: string): DigitalFile {
  expireStale();
  const found = row<OrderRow>(getDb().prepare("SELECT * FROM product_orders WHERE id=?").get(orderId));
  if (!found) throw notFound("Pesanan");
  if (found.user_id !== user.id && user.role !== "admin") throw forbidden();
  const file = downloadsOf(found.status, itemsOf(orderId).map((item) => ({ productId: item.product_id }))).find((item) => item.slug === slug);
  if (!file) throw notFound("Berkas");
  return file;
}

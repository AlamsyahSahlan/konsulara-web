import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { platformConfig } from "@/server/platform/config";
import { PlatformError } from "@/server/platform/errors";

export type PaymentMethod = "qris" | "transfer" | "ewallet";
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { qris: "QRIS", transfer: "Transfer bank (virtual account)", ewallet: "E-wallet" };

export type PaymentInstructions = {
  method: PaymentMethod;
  reference: string;
  amountIdr: number;
  expiresAt: string;
  simulated: boolean;
  paymentUrl?: string | null;
  steps: string[];
};

export type PaymentGateway = {
  name: string;
  simulated: boolean;
  createCharge: (input: {
    invoiceNumber: string;
    amountIdr: number;
    method: PaymentMethod;
    expiresAt: string;
    description?: string;
  }) => PaymentInstructions | Promise<PaymentInstructions>;
};

const simulatedGateway: PaymentGateway = {
  name: "simulasi",
  simulated: true,
  createCharge({ invoiceNumber, amountIdr, method, expiresAt }) {
    const suffix = randomBytes(5).toString("hex").toUpperCase();
    const reference = method === "transfer" ? `SIM-${String(parseInt(suffix.slice(0, 8), 16)).padStart(10, "0").slice(0, 10)}` : `SIM-${suffix}`;
    const steps: Record<PaymentMethod, string[]> = {
      qris: ["Ini SIMULASI. Tidak ada kode QRIS sungguhan.", `Referensi: ${reference}`, "Tekan tombol simulasi di bawah untuk menandai pembayaran berhasil."],
      transfer: ["Ini SIMULASI. Nomor virtual account di bawah tidak nyata dan tidak menerima uang.", `Nomor virtual account contoh: ${reference}`, "Tekan tombol simulasi di bawah untuk menandai pembayaran berhasil."],
      ewallet: ["Ini SIMULASI. Tidak ada aplikasi e-wallet yang dihubungi.", `Referensi: ${reference}`, "Tekan tombol simulasi di bawah untuk menandai pembayaran berhasil."],
    };
    void invoiceNumber;
    return { method, reference, amountIdr, expiresAt, simulated: true, paymentUrl: null, steps: steps[method] };
  },
};

const MIDTRANS_ENABLED_PAYMENTS: Record<PaymentMethod, string[]> = {
  qris: ["other_qris", "gopay"],
  transfer: ["bca_va", "bni_va", "bri_va", "permata_va"],
  ewallet: ["gopay", "shopeepay"],
};

function createMidtransGateway(serverKey: string, isProduction: boolean): PaymentGateway {
  const endpoint = isProduction
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";
  const auth = Buffer.from(`${serverKey}:`).toString("base64");
  return {
    name: "midtrans",
    simulated: false,
    async createCharge({ invoiceNumber, amountIdr, method, expiresAt, description }) {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          transaction_details: { order_id: invoiceNumber, gross_amount: amountIdr },
          enabled_payments: MIDTRANS_ENABLED_PAYMENTS[method],
          item_details: [{ id: invoiceNumber, price: amountIdr, quantity: 1, name: (description ?? invoiceNumber).slice(0, 50) }],
        }),
      });
      const data = (await response.json().catch(() => null)) as { token?: string; redirect_url?: string; error_messages?: string[] } | null;
      if (!response.ok || !data?.token || !data?.redirect_url) {
        throw new PlatformError("UNAVAILABLE", data?.error_messages?.[0] ?? "Gagal membuat sesi pembayaran pada penyedia Midtrans.");
      }
      return {
        method,
        reference: data.token,
        amountIdr,
        expiresAt,
        simulated: false,
        paymentUrl: data.redirect_url,
        steps: [
          "Klik tombol Bayar via Midtrans di bawah untuk membuka halaman pembayaran resmi.",
          `Selesaikan pembayaran menggunakan ${PAYMENT_METHOD_LABEL[method]} sebelum waktu kedaluwarsa.`,
          "Status tagihan diperbarui otomatis begitu pemberitahuan pembayaran diterima server.",
        ],
      };
    },
  };
}

export function verifyMidtransSignature(input: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const cfg = platformConfig();
  if (cfg.PAYMENT_MODE !== "midtrans" || !cfg.MIDTRANS_SERVER_KEY) return false;
  const expected = createHash("sha512")
    .update(`${input.orderId}${input.statusCode}${input.grossAmount}${cfg.MIDTRANS_SERVER_KEY}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input.signatureKey.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function getGateway(): PaymentGateway | null {
  const cfg = platformConfig();
  if (cfg.PAYMENT_MODE === "simulated") return simulatedGateway;
  if (cfg.PAYMENT_MODE === "midtrans" && cfg.MIDTRANS_SERVER_KEY) {
    return createMidtransGateway(cfg.MIDTRANS_SERVER_KEY, cfg.MIDTRANS_IS_PRODUCTION);
  }
  return null;
}

export function paymentsEnabled(): boolean {
  return getGateway() !== null;
}

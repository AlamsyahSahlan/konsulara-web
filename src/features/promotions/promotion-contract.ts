import { z } from "zod";

export const PROMOTION_KINDS = ["poster", "banner"] as const;
export type PromotionKind = typeof PROMOTION_KINDS[number];
export const PROMOTION_LABELS = { poster: "Poster", banner: "Spanduk" };
export const PROMOTION_MAX_PIXELS = 16_000_000;
export const PROMOTION_MAX_EDGE = 10_000;
const copy = (max: number) => z.string().trim().max(max).refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value.replace(/\n/g, "")), "Hapus karakter kontrol dari teks.");

export const promotionSizeSchema = z.strictObject({
  width: z.number({ error: "Isi lebar dengan angka yang valid." }).positive("Lebar harus lebih dari nol."),
  height: z.number({ error: "Isi tinggi dengan angka yang valid." }).positive("Tinggi harus lebih dari nol."), unit: z.enum(["px", "cm"]),
}).superRefine((size, ctx) => {
  for (const key of ["width", "height"] as const) {
    const value = size[key];
    if (size.unit === "px" && (!Number.isInteger(value) || value < 64 || value > PROMOTION_MAX_EDGE)) {
      ctx.addIssue({ code: "custom", path: [key], message: "Ukuran piksel harus bilangan bulat 64-10.000." });
    }
    if (size.unit === "cm" && (value < 0.5 || value > 500 || Math.abs(value * 100 - Math.round(value * 100)) > 0.000001)) {
      ctx.addIssue({ code: "custom", path: [key], message: "Ukuran cetak 0,5-500 cm, maksimal dua angka desimal." });
    }
  }
  if (size.unit === "px" && size.width * size.height > PROMOTION_MAX_PIXELS) {
    ctx.addIssue({ code: "custom", message: "Luas PNG maksimal 16 juta piksel. Kurangi lebar/tinggi atau gunakan cm dan PDF vektor." });
  }
});
export type PromotionSize = z.infer<typeof promotionSizeSchema>;
export const PROMOTION_ART = ["drink", "food", "upload", "none"] as const;
export const PROMOTION_ART_LABELS: Record<typeof PROMOTION_ART[number], string> = {
  drink: "Foto minuman / kopi (bawaan)", food: "Foto makanan (bawaan)", upload: "Foto produk saya sendiri (unggah)", none: "Tanpa foto (grafik huruf)",
};
export const PROMOTION_PHOTO_MAX_CHARS = 460_000;
export const PROMOTION_DECOR = ["none", "ceria", "meriah"] as const;
export const PROMOTION_DECOR_LABELS: Record<typeof PROMOTION_DECOR[number], string> = { none: "Polos", ceria: "Ceria (konfeti)", meriah: "Meriah (bendera, sinar, konfeti)" };
export const PROMOTION_PHOTO_SHAPES = ["auto", "circle", "rounded", "arch"] as const;
export const PROMOTION_PHOTO_SHAPE_LABELS: Record<typeof PROMOTION_PHOTO_SHAPES[number], string> = { auto: "Sesuai template", circle: "Lingkaran", rounded: "Kotak membulat", arch: "Lengkung" };
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat #RRGGBB.");
// Pengaturan tampilan manual; semua opsional agar desain lama tetap terbaca.
export const promotionStyleSchema = z.strictObject({
  decor: z.enum(PROMOTION_DECOR),
  photoShape: z.enum(PROMOTION_PHOTO_SHAPES),
  photoScale: z.number().min(0.5).max(1.6), photoX: z.number().min(-0.4).max(0.4), photoY: z.number().min(-0.4).max(0.4),
  photoZoom: z.number().min(1).max(3), photoFocusX: z.number().min(0).max(1), photoFocusY: z.number().min(0).max(1),
  headlineScale: z.number().min(0.5).max(1.2),
  badge: copy(24),
  accentColor: hexColor.nullable(), highlightColor: hexColor.nullable(),
});
export type PromotionStyle = z.infer<typeof promotionStyleSchema>;
export const DEFAULT_PROMOTION_STYLE: PromotionStyle = {
  decor: "meriah", photoShape: "auto", photoScale: 1, photoX: 0, photoY: 0, photoZoom: 1, photoFocusX: 0.5, photoFocusY: 0.5,
  headlineScale: 1, badge: "", accentColor: null, highlightColor: null,
};
// Desain lama memakai ilustrasi kartun: "food" tetap kuliner, sisanya menjadi tanpa foto.
const legacyArt = (value: unknown) => value === "creative" || value === "retail" || value === "general" ? "none" : value;
export const promotionInputSchema = z.strictObject({
  sourceIdeaId: z.enum(["idea-1", "idea-2", "idea-3"]).nullable(),
  name: copy(60), headline: copy(90), tagline: copy(120), offer: copy(220),
  price: copy(60), contact: copy(120), location: copy(100), callToAction: copy(40),
  illustration: z.preprocess(legacyArt, z.enum(PROMOTION_ART)),
  photo: z.string().regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/, "Foto unggahan tidak valid.").max(PROMOTION_PHOTO_MAX_CHARS, "Foto unggahan terlalu besar.").nullish(),
  style: promotionStyleSchema.optional(),
  template: z.enum(["studio", "bold", "elegant"]),
  palette: z.enum(["forest", "coral", "ocean", "sunrise", "royal"]),
  sizes: z.strictObject({ poster: promotionSizeSchema, banner: promotionSizeSchema }),
});
export type PromotionInput = z.infer<typeof promotionInputSchema>;
export const promotionSchema = z.strictObject({ updatedAt: z.iso.datetime(), input: promotionInputSchema });
export const promotionExportQuerySchema = z.strictObject({
  revision: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  kind: z.enum(PROMOTION_KINDS),
  idea: z.enum(["idea-1", "idea-2", "idea-3", "profile"]).optional(),
});

export function defaultPromotionInput(): PromotionInput {
  return {
    sourceIdeaId: null, name: "", headline: "", tagline: "", offer: "", price: "", contact: "", location: "",
    callToAction: "Hubungi kami", illustration: "none", photo: null, style: { ...DEFAULT_PROMOTION_STYLE }, template: "studio", palette: "forest",
    sizes: { poster: { width: 1080, height: 1350, unit: "px" }, banner: { width: 300, height: 100, unit: "cm" } },
  };
}

export function promotionExportIssues(input: PromotionInput): string[] {
  return [
    ...(!input.name ? ["Isi nama usaha."] : []),
    ...(!input.headline ? ["Isi judul promosi."] : []),
    ...(!input.contact ? ["Isi kontak usaha yang boleh dipublikasikan."] : []),
    ...(!input.callToAction ? ["Isi ajakan untuk pelanggan."] : []),
    ...(input.illustration === "upload" && !input.photo ? ["Unggah foto produk, atau pilih foto bawaan / tanpa foto."] : []),
    ...(Object.values(input).some((value) => typeof value === "string" && value.includes("[RAHASIA]")) ? ["Ganti teks rahasia yang telah disamarkan sebelum mengunduh."] : []),
  ];
}

export function promotionDimensions(raw: PromotionSize) {
  const size = promotionSizeSchema.parse(raw);
  const requestedWidth = size.unit === "px" ? size.width : Math.round(size.width / 2.54 * 150);
  const requestedHeight = size.unit === "px" ? size.height : Math.round(size.height / 2.54 * 150);
  const scale = size.unit === "px" ? 1 : Math.min(1, 6000 / requestedWidth, 6000 / requestedHeight,
    Math.sqrt(PROMOTION_MAX_PIXELS / (requestedWidth * requestedHeight)));
  return {
    pixelWidth: Math.max(1, Math.floor(requestedWidth * scale)),
    pixelHeight: Math.max(1, Math.floor(requestedHeight * scale)),
    pdfWidth: size.width * (size.unit === "cm" ? 72 / 2.54 : 72 / 96),
    pdfHeight: size.height * (size.unit === "cm" ? 72 / 2.54 : 72 / 96),
    pngReduced: scale < 1,
  };
}

export function promotionFilename(id: string, revision: number, kind: PromotionKind, extension: "png" | "pdf", idea?: string) {
  return `rintis-desain-${id}${idea ? `-${idea}` : ""}-r${revision}-${kind}.${extension}`;
}

import { defaultPromotionInput, type PromotionInput } from "@/features/promotions/promotion-contract";

// Synthetic promotional copy; never used as an application default.
export function promotionFixture(): PromotionInput {
  return {
    ...defaultPromotionInput(), sourceIdeaId: "idea-1",
    name: "Studio Uji", headline: "Desain poster untuk promosi usaha",
    tagline: "Pilihan desain untuk kebutuhan promosimu",
    offer: "Poster produk, acara, dan media sosial. Diskusikan kebutuhan desain sebelum memesan.",
    price: "Rp 50.000 / paket uji", contact: "studio@example.test | 0812 0000 0000",
    location: "Lokasi uji, bukan alamat pelanggan", illustration: "none",
  };
}

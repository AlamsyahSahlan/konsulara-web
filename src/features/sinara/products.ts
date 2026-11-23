// Katalog Toko Konsulara: buku tentang konsultasi dan pengembangan bisnis, berupa buku cetak yang dikirim
// dan e-book yang diunduh setelah dibayar. Harga selalu dibaca dari katalog di server, tidak dari data kiriman pengguna.
export type ProductKind = "digital" | "fisik";
export type ProductCategoryId = "memulai" | "keuangan" | "pemasaran" | "konsultasi";
export type DigitalFormat = "csv" | "pdf";

export type DigitalFile = { slug: string; label: string; format: DigitalFormat };

export type ProductItem = {
  id: string;
  title: string;
  category: ProductCategoryId;
  kind: ProductKind;
  priceIdr: number;
  summary: string;
  highlights: readonly string[];
  specs: readonly { label: string; value: string }[];
  files: readonly DigitalFile[];
  badge?: string;
  // Diisi server: foto sampul unggahan admin/konsultan (menggantikan sampul buatan), tautan toko Shopee, dan info konsultan penulis.
  photoUrl?: string | null;
  shopeeUrl?: string | null;
  published?: boolean;
  consultantId?: string | null;
  consultantName?: string | null;
  approvalStatus?: "pending" | "approved" | "rejected";
  rejectionReason?: string | null;
};

export type ProductCatalog = (id: string) => ProductItem | undefined;

export const PRODUCT_CATEGORIES: readonly { id: ProductCategoryId; name: string; description: string }[] = [
  { id: "memulai", name: "Memulai & Strategi Usaha", description: "Menemukan ide, merencanakan, dan memulai usaha" },
  { id: "keuangan", name: "Keuangan & Pembukuan", description: "Harga, arus kas, dan pencatatan usaha kecil" },
  { id: "pemasaran", name: "Pemasaran & Penjualan", description: "Menjangkau pelanggan dan menjual lebih banyak" },
  { id: "konsultasi", name: "Konsultasi & Manajemen", description: "Cara berpikir konsultan, SOP, dan mengelola tim" },
];

const FILE = {
  laporan: { slug: "template-laporan-keuangan", label: "Template Laporan Keuangan (Excel/CSV)", format: "csv" },
  hpp: { slug: "kalkulator-hpp", label: "Kalkulator Harga Pokok (Excel/CSV)", format: "csv" },
  konten: { slug: "kalender-konten-30-hari", label: "Kalender Konten 30 Hari (Excel/CSV)", format: "csv" },
  panduan: { slug: "panduan-mulai-usaha", label: "E-book Panduan Mulai Usaha (PDF)", format: "pdf" },
  dokumen: { slug: "paket-dokumen-usaha", label: "Paket Dokumen Usaha (PDF)", format: "pdf" },
} as const satisfies Record<string, DigitalFile>;

// Semua berkas yang dapat dibuat server. Pesanan lama tetap bisa mengunduh berkasnya walau produknya sudah diganti.
export const DIGITAL_FILES: readonly DigitalFile[] = Object.values(FILE);

const PRINT = (pages: number) => [
  { label: "Penulis", value: "Tim Konsulara (buku contoh)" },
  { label: "Halaman", value: `${pages} halaman` },
  { label: "Format", value: "Paperback, bahasa Indonesia" },
  { label: "Pengiriman", value: "Dikirim ke alamatmu" },
];

// Naikkan angka ini bila daftar bawaan diganti. Server lalu menyalin ulang daftar bawaan ke basis data.
export const SEED_VERSION = 2;

// ID produk bawaan versi 1 (barang non-buku). Dihapus atau disembunyikan saat server beralih ke daftar buku.
export const LEGACY_SEED_IDS: readonly string[] = [
  "template-laporan-keuangan", "kalkulator-hpp", "kalender-konten", "paket-dokumen-usaha", "buku-kas-harian", "buku-pesanan-stok", "label-kemasan-roll",
  "stiker-logo-usaha", "kotak-kraft", "paper-bag-kraft", "paket-starter-usaha", "paket-digital-lengkap",
];

// Buku contoh. Judul dan penulisnya fiktif untuk peragaan; admin mengganti dengan buku sungguhan, foto sampul, dan tautan Shopee.
export const SEED_PRODUCTS: readonly ProductItem[] = [
  {
    id: "mulai-dari-masalah", title: "Mulai dari Masalah: Cara Menemukan Ide Usaha yang Dibutuhkan Orang", category: "memulai", kind: "fisik", priceIdr: 79000,
    summary: "Panduan menemukan ide usaha dari masalah nyata di sekitarmu, lalu mengujinya murah sebelum mengeluarkan modal besar.",
    highlights: ["Lima cara menemukan masalah yang layak dijawab", "Uji ide 14 hari dengan modal kecil", "Contoh kasus usaha kuliner, jasa, dan toko online"], specs: PRINT(208),
    files: [],
  },
  {
    id: "ebook-mulai-usaha", title: "E-book Panduan Mulai Usaha dari Nol", category: "memulai", kind: "digital", priceIdr: 59000,
    summary: "Panduan enam langkah dari menemukan pelanggan sampai penjualan pertama, ditulis dengan bahasa sederhana dan contoh angka.",
    highlights: ["Enam langkah dengan contoh angka", "Daftar periksa 30 hari pertama", "Bisa dibaca di ponsel maupun dicetak"],
    specs: [{ label: "Penulis", value: "Tim Konsulara" }, { label: "Format", value: "E-book PDF" }, { label: "Pengiriman", value: "Unduh langsung setelah dibayar" }],
    files: [FILE.panduan],
  },
  {
    id: "rencana-bisnis-satu-halaman", title: "Rencana Bisnis Satu Halaman: Menyusun Strategi Tanpa Dokumen Tebal", category: "memulai", kind: "fisik", priceIdr: 69000,
    summary: "Cara merangkum pelanggan, penawaran, saluran, dan biaya usahamu dalam satu halaman, lengkap dengan lembar kerja yang bisa disalin.",
    highlights: ["Kerangka satu halaman yang mudah diisi", "Cocok untuk diskusi dengan konsultan atau pemodal", "Dilengkapi contoh rencana usaha kecil"], specs: PRINT(144),
    files: [],
  },
  {
    id: "keuangan-usaha-kecil", title: "Keuangan Usaha Kecil untuk Pemula: Mencatat, Memisahkan, dan Membaca Angka", category: "keuangan", kind: "fisik", priceIdr: 85000,
    summary: "Buku pegangan pemilik usaha yang belum punya pembukuan: cara mencatat, memisahkan uang pribadi dan usaha, serta membaca laporan sederhana.",
    highlights: ["Pencatatan harian dalam tiga menit", "Cara membaca laba rugi tanpa istilah rumit", "Kesalahan keuangan yang paling sering terjadi"], specs: PRINT(232),
    files: [],
  },
  {
    id: "harga-jual-titik-impas", title: "Menetapkan Harga Jual dan Menghitung Titik Impas", category: "keuangan", kind: "fisik", priceIdr: 75000,
    summary: "Langkah menghitung harga pokok, menentukan harga jual yang menyisakan laba, dan mengetahui berapa yang harus terjual agar usaha tidak rugi.",
    highlights: ["Rumus harga pokok dengan contoh produk nyata", "Titik impas dijelaskan dengan angka sehari-hari", "Latihan soal di setiap bab"], specs: PRINT(176),
    files: [],
  },
  {
    id: "arus-kas-tidak-misterius", title: "Arus Kas Tidak Lagi Misterius: Menjaga Uang Usaha Tetap Sehat", category: "keuangan", kind: "fisik", priceIdr: 79000,
    summary: "Mengapa usaha yang ramai bisa kehabisan uang, dan bagaimana memperkirakan arus kas beberapa bulan ke depan.",
    highlights: ["Beda laba dan uang tunai dijelaskan sederhana", "Proyeksi arus kas 6 bulan langkah demi langkah", "Tanda-tanda awal usaha kekurangan kas"], specs: PRINT(160),
    files: [],
  },
  {
    id: "pemasaran-media-sosial-umkm", title: "Pemasaran Media Sosial untuk UMKM: Rencana Konten yang Bisa Dijalankan", category: "pemasaran", kind: "fisik", priceIdr: 89000,
    summary: "Menyusun rencana konten sebulan, menulis ajakan beli yang jelas, dan mengukur akun mana yang benar-benar membawa pembeli.",
    highlights: ["Kerangka konten edukasi, bukti, dan penawaran", "Contoh teks unggahan siap disesuaikan", "Cara membaca angka jangkauan dan penjualan"], specs: PRINT(216),
    files: [],
  },
  {
    id: "jualan-di-marketplace", title: "Jualan di Marketplace: Dari Foto Produk Sampai Ulasan Pembeli", category: "pemasaran", kind: "fisik", priceIdr: 82000,
    summary: "Panduan membuka dan merapikan toko di marketplace: judul, foto, deskripsi, harga, dan cara mengelola ulasan.",
    highlights: ["Daftar periksa toko marketplace yang rapi", "Cara menulis judul produk yang mudah dicari", "Menangani ulasan buruk dengan tenang"], specs: PRINT(192),
    files: [],
  },
  {
    id: "pelanggan-kembali-membeli", title: "Cara Membuat Pelanggan Kembali Membeli", category: "pemasaran", kind: "fisik", priceIdr: 72000,
    summary: "Mempertahankan pelanggan lebih murah daripada mencari yang baru. Buku ini membahas pelayanan, pesan lanjutan, dan program sederhana.",
    highlights: ["Rutinitas tindak lanjut setelah pembelian", "Program pelanggan setia tanpa biaya besar", "Contoh pesan WhatsApp yang sopan dan efektif"], specs: PRINT(152),
    files: [],
  },
  {
    id: "menjadi-konsultan-bisnis", title: "Menjadi Konsultan Bisnis: Dari Diagnosa Masalah sampai Laporan Rekomendasi", category: "konsultasi", kind: "fisik", priceIdr: 119000,
    summary: "Panduan bagi yang ingin menjadi konsultan bisnis UMKM: cara mewawancarai klien, mendiagnosa masalah, dan menulis rekomendasi yang bisa dijalankan.",
    highlights: ["Alur kerja satu proyek konsultasi dari awal sampai akhir", "Templat pertanyaan wawancara dan laporan", "Etika, batas tanggung jawab, dan cara menetapkan tarif"], specs: PRINT(288),
    files: [], 
  },
  {
    id: "bertanya-seperti-konsultan", title: "Bertanya Seperti Konsultan: 50 Pertanyaan untuk Memeriksa Usahamu", category: "konsultasi", kind: "fisik", priceIdr: 95000,
    summary: "Kumpulan pertanyaan tajam yang biasa diajukan konsultan untuk menemukan akar masalah pada keuangan, pelanggan, operasional, dan tim.",
    highlights: ["50 pertanyaan dikelompokkan per bidang usaha", "Cara menafsirkan jawabanmu sendiri", "Kapan masalahnya perlu dibawa ke konsultan"], specs: PRINT(184),
    files: [],
  },
  {
    id: "sop-dan-tim", title: "SOP dan Tim: Merapikan Usaha yang Mulai Membesar", category: "konsultasi", kind: "fisik", priceIdr: 98000,
    summary: "Saat usaha tidak lagi bisa dikerjakan sendiri, SOP dan pembagian tugas menjadi kunci. Buku ini menunjukkan cara menyusunnya sederhana.",
    highlights: ["Menyusun tiga SOP inti dalam satu akhir pekan", "Uraian tugas dan target untuk tim kecil", "Mendelegasikan tanpa kehilangan kendali"], specs: PRINT(224),
    files: [],
  },
  {
    id: "konsultasi-bisnis-umkm", title: "Konsultasi Bisnis untuk UMKM: Kapan Perlu dan Bagaimana Memilih Konsultan", category: "konsultasi", kind: "fisik", priceIdr: 89000,
    summary: "Panduan bagi pemilik usaha untuk menilai kapan perlu konsultan, bagaimana memilihnya, dan cara mendapatkan hasil maksimal dari sesinya.",
    highlights: ["Tanda usaha sudah perlu konsultan", "Pertanyaan sebelum memilih dan membayar konsultan", "Menyiapkan data agar sesi konsultasi tidak terbuang"], specs: PRINT(168),
    files: [],
  },
];

export function findSeedProduct(id: string): ProductItem | undefined {
  return SEED_PRODUCTS.find((item) => item.id === id);
}

export function findProductCategory(id: string) {
  return PRODUCT_CATEGORIES.find((item) => item.id === id);
}

export function findDigitalFile(slug: string): DigitalFile | undefined {
  return DIGITAL_FILES.find((file) => file.slug === slug);
}

export const PRODUCT_QTY_MAX = 10;
export const PRODUCT_CART_LIMIT = 8;
export const SHIPPING_FLAT_IDR = 15000;
export const FREE_SHIPPING_FROM_IDR = 150000;

export type ProductOrderLine = { productId: string; qty: number };
export type QuoteLine = { product: ProductItem; qty: number; totalIdr: number };
export type Quote = { lines: QuoteLine[]; subtotalIdr: number; shippingIdr: number; totalIdr: number; hasPhysical: boolean; hasDigital: boolean };

// Ongkir tetap Rp15.000 per pesanan bila ada barang fisik, gratis bila belanja barang fisik mencapai Rp150.000.
export function quoteOrder(items: readonly ProductOrderLine[], find: ProductCatalog): Quote {
  const lines = items.flatMap<QuoteLine>(({ productId, qty }) => {
    const product = find(productId);
    return product ? [{ product, qty, totalIdr: product.priceIdr * qty }] : [];
  });
  const subtotalIdr = lines.reduce((sum, line) => sum + line.totalIdr, 0);
  const physicalIdr = lines.filter((line) => line.product.kind === "fisik").reduce((sum, line) => sum + line.totalIdr, 0);
  const hasPhysical = physicalIdr > 0;
  const shippingIdr = hasPhysical && physicalIdr < FREE_SHIPPING_FROM_IDR ? SHIPPING_FLAT_IDR : 0;
  return { lines, subtotalIdr, shippingIdr, totalIdr: subtotalIdr + shippingIdr, hasPhysical, hasDigital: lines.some((line) => line.product.kind === "digital") };
}

export type OrderContact = { contactName: string; phone: string; address: string };

export function validateProductOrder(items: readonly ProductOrderLine[], contact: OrderContact, find: ProductCatalog): string | null {
  if (items.length === 0) return "Keranjang masih kosong.";
  if (items.length > PRODUCT_CART_LIMIT) return `Satu pesanan maksimal ${PRODUCT_CART_LIMIT} jenis produk.`;
  const seen = new Set<string>();
  for (const item of items) {
    if (!find(item.productId)) return "Ada produk yang tidak ditemukan atau sudah tidak dijual.";
    if (seen.has(item.productId)) return "Produk yang sama muncul dua kali.";
    seen.add(item.productId);
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > PRODUCT_QTY_MAX) return `Jumlah tiap produk 1 sampai ${PRODUCT_QTY_MAX}.`;
  }
  const name = contact.contactName.trim();
  if (name.length < 2 || name.length > 60) return "Nama harus 2 sampai 60 karakter.";
  const digits = contact.phone.replace(/[\s\-+()]/g, "");
  if (!/^\d{9,15}$/.test(digits)) return "Nomor telepon harus 9 sampai 15 angka.";
  if (quoteOrder(items, find).hasPhysical) {
    const address = contact.address.trim();
    if (address.length < 15) return "Tulis alamat lengkap minimal 15 karakter (jalan, kelurahan, kota, kode pos).";
    if (address.length > 300) return "Alamat maksimal 300 karakter.";
  }
  return null;
}

// Tautan Shopee hanya boleh https ke domain Shopee, agar admin tidak tanpa sengaja memasang tautan ke situs lain.
export function normalizeShopeeUrl(value: string): string | null {
  const text = value.trim();
  if (!text) return "";
  let url: URL;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const ok = host === "shope.ee" || host === "shp.ee" || /(^|\.)shopee\.(co\.id|com|co\.th|sg|ph|vn|com\.my|tw)$/.test(host);
  return ok ? url.toString() : null;
}

export type ProductOrderStatus = "menunggu_pembayaran" | "diproses" | "dikirim" | "selesai" | "dibatalkan" | "kedaluwarsa";

export const PRODUCT_ORDER_STATUS_LABEL: Record<ProductOrderStatus, string> = {
  menunggu_pembayaran: "Menunggu pembayaran",
  diproses: "Sedang dikemas",
  dikirim: "Dalam pengiriman",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  kedaluwarsa: "Kedaluwarsa (belum dibayar)",
};

const PRODUCT_TRANSITIONS: Record<ProductOrderStatus, readonly ProductOrderStatus[]> = {
  menunggu_pembayaran: ["diproses", "selesai", "dibatalkan", "kedaluwarsa"],
  diproses: ["dikirim", "dibatalkan"],
  dikirim: ["selesai"],
  selesai: [],
  dibatalkan: [],
  kedaluwarsa: [],
};

export function canTransitionProductOrder(from: ProductOrderStatus, to: ProductOrderStatus): boolean {
  return PRODUCT_TRANSITIONS[from].includes(to);
}

import {
  Banknote,
  Compass,
  Globe,
  Megaphone,
  Scale,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

export type CategoryId = "keuangan" | "pemasaran" | "operasional" | "sdm" | "legalitas" | "digital" | "strategi";

export type ProblemCategory = {
  id: CategoryId;
  name: string;
  consultantTitle: string;
  description: string;
  icon: LucideIcon;
  // Kata kunci huruf kecil. Frasa lebih dari satu kata dinilai lebih kuat.
  keywords: readonly string[];
  causes: readonly string[];
  nextSteps: readonly string[];
};

// Padanan "spesialis" di Alodokter: setiap bidang masalah diarahkan ke konsultan yang sesuai.
export const CATEGORIES: readonly ProblemCategory[] = [
  {
    id: "keuangan",
    name: "Keuangan & Modal",
    consultantTitle: "Konsultan Keuangan",
    description: "Arus kas seret, rugi, utang, harga jual dan margin, pembukuan, serta kebutuhan modal.",
    icon: Banknote,
    keywords: ["uang", "kas", "arus kas", "rugi", "utang", "hutang", "modal", "margin", "laba", "untung", "harga jual", "hpp", "pembukuan", "cicilan", "pinjaman", "pinjol", "biaya", "boros", "tagihan", "bangkrut"],
    causes: [
      "Uang usaha dan uang pribadi masih tercampur sehingga arus kas sulit dibaca.",
      "Harga jual belum menghitung seluruh biaya (bahan, tenaga, sewa, promosi, dan penyusutan).",
      "Piutang pelanggan terlalu lama, sementara tagihan pemasok harus dibayar tepat waktu.",
    ],
    nextSteps: [
      "Catat semua pemasukan dan pengeluaran selama 30 hari tanpa terkecuali.",
      "Hitung ulang harga pokok per produk, lalu bandingkan dengan harga jual saat ini.",
      "Susun daftar utang berdasarkan bunga dan jatuh tempo sebelum membahasnya dengan konsultan.",
    ],
  },
  {
    id: "pemasaran",
    name: "Pemasaran & Penjualan",
    consultantTitle: "Konsultan Pemasaran",
    description: "Omzet turun, pelanggan sepi, promosi tidak efektif, branding, dan strategi penjualan.",
    icon: Megaphone,
    keywords: ["omzet", "omset", "penjualan", "pelanggan", "pembeli", "sepi", "promosi", "iklan", "brand", "branding", "konten", "sosmed", "instagram", "tiktok", "diskon", "repeat order", "laris", "tidak laku", "kurang laku", "customer"],
    causes: [
      "Pasar sasaran belum jelas, sehingga pesan promosi tidak menyentuh calon pembeli.",
      "Promosi tidak konsisten atau hanya mengandalkan satu kanal.",
      "Pelanggan lama tidak dihubungi lagi sehingga pembelian ulang rendah.",
    ],
    nextSteps: [
      "Tulis profil tiga pelanggan terbaik: siapa mereka, mengapa membeli, dan dari mana mengenal usaha Anda.",
      "Bandingkan omzet per kanal selama tiga bulan terakhir untuk melihat kanal yang masih bekerja.",
      "Hubungi 20 pelanggan lama dengan penawaran sederhana untuk menguji minat beli ulang.",
    ],
  },
  {
    id: "operasional",
    name: "Operasional & Stok",
    consultantTitle: "Konsultan Operasional",
    description: "Stok kosong atau menumpuk, produksi lambat, pemasok, kualitas, dan efisiensi kerja.",
    icon: Truck,
    keywords: ["stok", "persediaan", "produksi", "supplier", "pemasok", "gudang", "pengiriman", "kualitas", "cacat", "retur", "antrean", "antri", "lambat", "bahan baku", "resep", "sop", "efisiensi", "limbah", "terlambat"],
    causes: [
      "Pembelian stok berdasarkan perkiraan, bukan data penjualan per produk.",
      "Proses kerja belum memiliki standar tertulis sehingga hasil dan waktu tidak konsisten.",
      "Bergantung pada satu pemasok tanpa cadangan.",
    ],
    nextSteps: [
      "Catat stok awal, stok masuk, dan terjual selama dua minggu untuk melihat produk yang cepat dan lambat.",
      "Tuliskan langkah kerja inti dari pesanan masuk sampai barang diterima pelanggan.",
      "Cari minimal satu pemasok cadangan untuk bahan yang paling kritis.",
    ],
  },
  {
    id: "sdm",
    name: "SDM & Tim",
    consultantTitle: "Konsultan SDM",
    description: "Karyawan sering keluar, kinerja tim, perekrutan, pembagian tugas, dan budaya kerja.",
    icon: Users,
    keywords: ["karyawan", "pegawai", "tim", "staf", "staff", "rekrut", "merekrut", "resign", "keluar kerja", "turnover", "kinerja", "malas", "gaji", "upah", "bonus", "pembagian tugas", "partner", "mitra kerja", "cekcok"],
    causes: [
      "Tugas dan target tiap orang belum jelas sehingga mudah terjadi saling mengandalkan.",
      "Sistem penggajian dan penghargaan belum terukur atau dirasa tidak adil.",
      "Pemilik masih mengerjakan semuanya sehingga tim tidak diberi ruang mengambil keputusan.",
    ],
    nextSteps: [
      "Tulis uraian tugas singkat untuk setiap posisi beserta satu ukuran keberhasilan.",
      "Adakan pertemuan satu lawan satu dengan anggota tim untuk mendengar kendala mereka.",
      "Catat alasan karyawan yang keluar dalam setahun terakhir untuk melihat pola.",
    ],
  },
  {
    id: "legalitas",
    name: "Legalitas & Perizinan",
    consultantTitle: "Konsultan Legalitas",
    description: "NIB, izin edar, halal, merek dagang, pajak usaha, dan kontrak dengan mitra.",
    icon: Scale,
    keywords: ["izin", "perizinan", "nib", "oss", "pirt", "bpom", "halal", "merek", "hak cipta", "npwp", "pajak", "pkp", "legalitas", "badan usaha", "cv", "pt", "kontrak", "perjanjian", "sengketa", "surat"],
    causes: [
      "Usaha berjalan tanpa identitas hukum sehingga sulit ikut tender, kemitraan, atau mengajukan pembiayaan.",
      "Persyaratan izin produk belum dipetakan sesuai jenis usaha.",
      "Perjanjian dengan mitra hanya berupa kesepakatan lisan.",
    ],
    nextSteps: [
      "Tentukan jenis usaha dan bentuk badan usaha yang paling sesuai dengan rencana tiga tahun ke depan.",
      "Kumpulkan data dasar: KTP, NPWP, alamat usaha, dan kode bidang usaha (KBLI).",
      "Cek izin tambahan yang berlaku untuk produk Anda sebelum mulai mengurus.",
    ],
  },
  {
    id: "digital",
    name: "Digital & Penjualan Online",
    consultantTitle: "Konsultan Bisnis Digital",
    description: "Marketplace, toko online, website, iklan digital, dan pemanfaatan teknologi usaha.",
    icon: Globe,
    keywords: ["online", "marketplace", "shopee", "tokopedia", "lazada", "tiktok shop", "website", "toko online", "e-commerce", "ecommerce", "google maps", "ads", "digital", "aplikasi", "qris", "kasir", "ongkir", "etalase"],
    causes: [
      "Tampilan toko online belum menjawab pertanyaan utama calon pembeli (foto, deskripsi, ulasan).",
      "Biaya iklan tidak dipantau terhadap penjualan yang benar-benar masuk.",
      "Pencatatan pesanan dari beberapa kanal masih manual sehingga rawan salah.",
    ],
    nextSteps: [
      "Periksa 10 produk terlaris: foto, judul, deskripsi, dan harga dibandingkan pesaing terdekat.",
      "Hitung biaya iklan dibagi jumlah pesanan agar terlihat biaya per pesanan.",
      "Pilih satu alat pencatatan (kasir atau spreadsheet) yang dipakai untuk semua kanal.",
    ],
  },
  {
    id: "strategi",
    name: "Strategi & Pertumbuhan",
    consultantTitle: "Konsultan Strategi Bisnis",
    description: "Ide usaha baru, validasi pasar, ekspansi, model bisnis, persaingan, dan kemitraan.",
    icon: Compass,
    keywords: ["ide usaha", "ide bisnis", "mau usaha", "mulai usaha", "merintis", "ekspansi", "cabang", "waralaba", "franchise", "pesaing", "kompetitor", "persaingan", "model bisnis", "pivot", "berkembang", "tumbuh", "investor", "kemitraan", "diversifikasi", "peluang"],
    causes: [
      "Ide belum diuji ke calon pembeli sebelum modal besar dikeluarkan.",
      "Pertumbuhan dikejar tanpa memastikan unit usaha pertama sudah menguntungkan.",
      "Keunggulan dibanding pesaing belum dirumuskan dengan jelas.",
    ],
    nextSteps: [
      "Tulis dalam satu kalimat: siapa pelanggan Anda, masalah apa yang diselesaikan, dan mengapa memilih Anda.",
      "Uji ide dengan pre-order atau percobaan kecil sebelum membeli stok atau peralatan besar.",
      "Hitung titik impas untuk rencana ekspansi sebelum menandatangani sewa atau kontrak baru.",
    ],
  },
];

export function findCategory(id: string): ProblemCategory | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

export type QuickComplaint = {
  id: string;
  label: string;
  weights: Partial<Record<CategoryId, number>>;
};

// Padanan "pilih gejala" di Alodokter: keluhan umum yang bisa dipilih tanpa mengetik.
export const QUICK_COMPLAINTS: readonly QuickComplaint[] = [
  { id: "omzet-turun", label: "Omzet turun", weights: { pemasaran: 2, keuangan: 1 } },
  { id: "pelanggan-sepi", label: "Pelanggan sepi", weights: { pemasaran: 3 } },
  { id: "arus-kas", label: "Uang cepat habis / arus kas seret", weights: { keuangan: 3 } },
  { id: "margin-tipis", label: "Harga jual bingung / untung tipis", weights: { keuangan: 2, strategi: 1 } },
  { id: "utang", label: "Utang usaha menumpuk", weights: { keuangan: 3 } },
  { id: "stok", label: "Stok sering kosong atau menumpuk", weights: { operasional: 3 } },
  { id: "produksi", label: "Produksi lambat / banyak yang cacat", weights: { operasional: 3 } },
  { id: "karyawan-keluar", label: "Karyawan sering keluar", weights: { sdm: 3 } },
  { id: "kinerja-tim", label: "Kinerja tim rendah", weights: { sdm: 3 } },
  { id: "izin-usaha", label: "Belum punya izin usaha (NIB/PIRT/halal)", weights: { legalitas: 3 } },
  { id: "pajak", label: "Bingung urusan pajak usaha", weights: { legalitas: 2, keuangan: 1 } },
  { id: "belum-online", label: "Belum jualan online", weights: { digital: 3 } },
  { id: "toko-online-sepi", label: "Toko online sepi / iklan boncos", weights: { digital: 2, pemasaran: 2 } },
  { id: "ekspansi", label: "Ingin buka cabang / ekspansi", weights: { strategi: 3 } },
  { id: "belum-ada-ide", label: "Belum punya ide usaha", weights: { strategi: 3 } },
  { id: "pesaing", label: "Pesaing makin banyak", weights: { strategi: 2, pemasaran: 1 } },
];

export function findComplaint(id: string): QuickComplaint | undefined {
  return QUICK_COMPLAINTS.find((complaint) => complaint.id === id);
}

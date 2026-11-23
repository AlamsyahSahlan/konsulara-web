import type { CategoryId } from "@/features/sinara/categories";
import { MORE_ARTICLES } from "@/features/sinara/articles-more";

export type ArticleSection = { heading: string; paragraphs: readonly string[]; bullets?: readonly string[] };

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  category: CategoryId;
  readMinutes: number;
  published: string;
  sections: readonly ArticleSection[];
};

// Konten edukasi umum untuk demo. Bukan nasihat hukum, pajak, atau keuangan yang disesuaikan dengan kondisi Anda.
const BASE_ARTICLES: readonly Article[] = [
  {
    slug: "tanda-arus-kas-bermasalah",
    title: "5 Tanda Arus Kas Usaha Mulai Bermasalah",
    excerpt: "Omzet terlihat ramai tetapi uang tidak pernah tersisa? Kenali tanda-tanda awalnya sebelum terlambat.",
    category: "keuangan",
    readMinutes: 4,
    published: "2026-09-12",
    sections: [
      {
        heading: "Untung di atas kertas belum tentu ada uangnya",
        paragraphs: [
          "Arus kas adalah pergerakan uang yang benar-benar masuk dan keluar. Usaha bisa terlihat laris tetapi kehabisan uang tunai karena pembayaran pelanggan datang terlambat sementara tagihan pemasok jatuh tempo lebih cepat.",
        ],
      },
      {
        heading: "Lima tanda yang perlu diwaspadai",
        paragraphs: ["Jika dua atau lebih tanda berikut muncul, saatnya memeriksa arus kas secara serius."],
        bullets: [
          "Sering menutup kebutuhan operasional dengan uang pribadi atau pinjaman jangka pendek.",
          "Pembayaran pemasok atau gaji mulai ditunda.",
          "Piutang pelanggan menumpuk dan sulit ditagih.",
          "Stok menumpuk sehingga uang tersimpan dalam barang yang belum laku.",
          "Tidak tahu persis berapa uang usaha yang tersedia hari ini.",
        ],
      },
      {
        heading: "Langkah pertama yang bisa dilakukan hari ini",
        paragraphs: [
          "Pisahkan rekening usaha dari rekening pribadi, lalu catat setiap pemasukan dan pengeluaran selama 30 hari. Catatan sederhana di spreadsheet sudah cukup untuk melihat pola. Setelah itu, bahas hasilnya dengan konsultan keuangan agar rencana perbaikannya sesuai kondisi usaha Anda.",
        ],
      },
    ],
  },
  {
    slug: "omzet-turun-cek-dulu",
    title: "Omzet Turun? Cek 4 Hal Ini Sebelum Banting Harga",
    excerpt: "Diskon besar sering terasa seperti jalan pintas, tetapi bisa menggerus margin tanpa memperbaiki penyebabnya.",
    category: "pemasaran",
    readMinutes: 5,
    published: "2026-09-20",
    sections: [
      {
        heading: "Cari tahu dulu mana yang turun",
        paragraphs: [
          "Omzet adalah hasil jumlah pembeli dikali jumlah belanja per pembeli. Penurunan bisa berasal dari salah satunya, dan penanganannya berbeda.",
        ],
      },
      {
        heading: "Empat hal yang perlu diperiksa",
        paragraphs: ["Periksa urutan berikut sebelum memutuskan memberi diskon."],
        bullets: [
          "Jumlah pembeli baru: apakah kanal promosi utama masih menjangkau orang?",
          "Pembelian ulang: apakah pelanggan lama berhenti kembali?",
          "Nilai belanja rata-rata: apakah pembeli membeli lebih sedikit atau memilih produk termurah?",
          "Faktor luar: musim, pesaing baru, atau perubahan lokasi dan jam buka.",
        ],
      },
      {
        heading: "Kapan perlu bantuan konsultan",
        paragraphs: [
          "Bila penurunan berlangsung lebih dari dua bulan atau penyebabnya tidak jelas setelah memeriksa keempat hal di atas, konsultan pemasaran dapat membantu membaca data penjualan dan menyusun rencana pemulihan yang terukur.",
        ],
      },
    ],
  },
  {
    slug: "cara-menentukan-harga-jual",
    title: "Cara Sederhana Menentukan Harga Jual agar Tidak Rugi",
    excerpt: "Harga jual yang hanya meniru pesaing sering mengabaikan biaya Anda sendiri. Hitung dari biaya, bukan dari tebakan.",
    category: "keuangan",
    readMinutes: 5,
    published: "2026-09-28",
    sections: [
      {
        heading: "Mulai dari harga pokok",
        paragraphs: [
          "Harga pokok per produk mencakup bahan, tenaga kerja langsung, kemasan, dan bagian biaya tetap seperti sewa, listrik, serta promosi. Banyak usaha kecil hanya menghitung bahan sehingga margin terlihat lebih besar dari kenyataan.",
        ],
      },
      {
        heading: "Langkah menghitung",
        paragraphs: [],
        bullets: [
          "Jumlahkan biaya tetap bulanan lalu bagi dengan perkiraan jumlah produk terjual.",
          "Tambahkan biaya bahan, kemasan, dan tenaga per produk.",
          "Tentukan margin yang diinginkan, lalu bandingkan hasilnya dengan harga pesaing.",
          "Uji harga dalam jumlah kecil sebelum mengubah seluruh daftar harga.",
        ],
      },
      {
        heading: "Jika harga hasil hitungan lebih tinggi dari pasar",
        paragraphs: [
          "Itu tanda untuk menurunkan biaya atau memperkuat nilai produk, bukan serta-merta menurunkan harga di bawah biaya. Diskusikan pilihan ini dengan konsultan keuangan atau strategi.",
        ],
      },
    ],
  },
  {
    slug: "mengurus-nib-umkm",
    title: "Mengenal NIB: Identitas Usaha untuk UMKM",
    excerpt: "Nomor Induk Berusaha (NIB) menjadi pintu masuk berbagai perizinan. Berikut gambaran umum cara mengurusnya.",
    category: "legalitas",
    readMinutes: 4,
    published: "2026-10-02",
    sections: [
      {
        heading: "Apa itu NIB",
        paragraphs: [
          "NIB adalah identitas pelaku usaha yang diterbitkan melalui sistem perizinan berusaha terintegrasi (OSS). Dengan NIB, usaha Anda tercatat secara resmi dan lebih mudah mengakses kemitraan serta pembiayaan.",
        ],
      },
      {
        heading: "Persiapan umum",
        paragraphs: ["Persyaratan dapat berbeda menurut jenis usaha dan peraturan terbaru, jadi periksa informasi resmi sebelum mendaftar."],
        bullets: [
          "Data identitas pemilik dan NPWP.",
          "Alamat dan bidang kegiatan usaha (KBLI).",
          "Rencana modal usaha dan jumlah tenaga kerja.",
        ],
      },
      {
        heading: "Izin tambahan",
        paragraphs: [
          "Produk makanan, minuman, dan kosmetik biasanya memerlukan izin lain seperti izin edar atau sertifikasi halal. Konsultan legalitas dapat membantu memetakan izin mana yang berlaku untuk produk Anda.",
        ],
      },
    ],
  },
  {
    slug: "stok-menumpuk-atau-kosong",
    title: "Stok Menumpuk atau Sering Kosong? Mulai dari Data Penjualan",
    excerpt: "Dua masalah yang tampak berlawanan ini sering berasal dari satu sebab: pembelian stok tanpa data.",
    category: "operasional",
    readMinutes: 4,
    published: "2026-10-05",
    sections: [
      {
        heading: "Dua sisi dari satu masalah",
        paragraphs: [
          "Stok menumpuk mengikat uang tunai dan berisiko rusak atau kedaluwarsa. Stok kosong membuat pelanggan pergi ke pesaing. Keduanya biasanya muncul ketika jumlah pembelian ditentukan dari perasaan.",
        ],
      },
      {
        heading: "Cara memulai",
        paragraphs: [],
        bullets: [
          "Catat penjualan harian per produk selama minimal dua minggu.",
          "Kelompokkan produk menjadi cepat laku, sedang, dan lambat.",
          "Tetapkan batas stok minimum untuk produk cepat laku agar tahu kapan memesan ulang.",
          "Kurangi pembelian produk yang lambat dan cari cara menghabiskannya, misalnya paket bundel.",
        ],
      },
    ],
  },
  {
    slug: "karyawan-sering-keluar",
    title: "Karyawan Sering Keluar? Mungkin Ini Penyebabnya",
    excerpt: "Pergantian karyawan yang tinggi mahal biayanya. Kenali akar masalah sebelum menambah gaji atau perekrutan baru.",
    category: "sdm",
    readMinutes: 4,
    published: "2026-10-08",
    sections: [
      {
        heading: "Gaji bukan satu-satunya alasan",
        paragraphs: [
          "Karyawan sering pergi karena tugas yang tidak jelas, tidak ada kesempatan belajar, atau merasa kerja kerasnya tidak dihargai. Menaikkan gaji tanpa memperbaiki hal-hal ini sering tidak menyelesaikan masalah.",
        ],
      },
      {
        heading: "Yang bisa dilakukan segera",
        paragraphs: [],
        bullets: [
          "Tuliskan uraian tugas dan target yang jelas untuk setiap posisi.",
          "Ajak karyawan berbicara satu lawan satu secara rutin.",
          "Pastikan sistem gaji, lembur, dan bonus transparan dan dibayar tepat waktu.",
          "Catat alasan setiap karyawan keluar untuk melihat pola.",
        ],
      },
    ],
  },
  {
    slug: "mulai-jualan-online",
    title: "Mulai Jualan Online: Marketplace atau Media Sosial?",
    excerpt: "Tidak perlu memilih semuanya sekaligus. Mulai dari satu kanal yang paling dekat dengan pelanggan Anda.",
    category: "digital",
    readMinutes: 5,
    published: "2026-10-12",
    sections: [
      {
        heading: "Pahami perbedaan dasarnya",
        paragraphs: [
          "Marketplace mempertemukan Anda dengan pembeli yang sudah berniat membeli, tetapi persaingan harga ketat dan ada biaya layanan. Media sosial membangun hubungan dan merek, tetapi butuh konsistensi membuat konten.",
        ],
      },
      {
        heading: "Cara memilih kanal pertama",
        paragraphs: [],
        bullets: [
          "Lihat di mana pelanggan Anda biasa mencari produk sejenis.",
          "Hitung biaya layanan dan ongkir terhadap margin Anda.",
          "Siapkan foto, judul, dan deskripsi yang menjawab pertanyaan utama pembeli.",
          "Ukur hasilnya selama satu bulan sebelum menambah kanal baru.",
        ],
      },
    ],
  },
  {
    slug: "kapan-perlu-konsultan-bisnis",
    title: "Kapan Waktu yang Tepat Menemui Konsultan Bisnis?",
    excerpt: "Banyak pemilik usaha baru mencari bantuan saat sudah sangat terlambat. Kenali tanda bahwa Anda sudah perlu.",
    category: "strategi",
    readMinutes: 3,
    published: "2026-10-15",
    sections: [
      {
        heading: "Jangan menunggu krisis",
        paragraphs: [
          "Konsultan paling berguna ketika masalah masih bisa diperbaiki dengan perubahan kecil. Menunggu sampai usaha hampir tutup membuat pilihan semakin sempit.",
        ],
      },
      {
        heading: "Tanda Anda sudah perlu",
        paragraphs: [],
        bullets: [
          "Masalah yang sama berulang dan sudah beberapa kali dicoba diatasi sendiri.",
          "Keputusan besar akan diambil, misalnya ekspansi atau pinjaman.",
          "Anda tidak tahu bagian usaha mana yang sebenarnya bermasalah.",
          "Waktu Anda habis untuk urusan harian sehingga tidak sempat memikirkan arah usaha.",
        ],
      },
      {
        heading: "Siapkan diri sebelum bertemu",
        paragraphs: [
          "Bawa catatan penjualan, biaya, dan ringkasan masalah. Gunakan fitur Cek Masalah di Konsulara untuk merangkum keluhan Anda dan menemukan konsultan dengan bidang yang sesuai.",
        ],
      },
    ],
  },
];

// Artikel dasar ditambah artikel tambahan, diurutkan dari yang terbaru.
export const ARTICLES: readonly Article[] = [...BASE_ARTICLES, ...MORE_ARTICLES]
  .sort((a, b) => b.published.localeCompare(a.published));

export function findArticle(slug: string): Article | undefined {
  return ARTICLES.find((article) => article.slug === slug);
}

export function articlesByCategory(category: CategoryId, excludeSlug?: string): readonly Article[] {
  return ARTICLES.filter((article) => article.category === category && article.slug !== excludeSlug);
}

export function formatPublished(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

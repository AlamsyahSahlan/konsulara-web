import type { CategoryId } from "@/features/sinara/categories";

export const SESSION_DURATION_MINUTES = 60;

export type Channel = "chat" | "video" | "telepon" | "tatap-muka";

export const CHANNEL_LABEL: Record<Channel, string> = {
  chat: "Chat",
  video: "Video call",
  telepon: "Telepon",
  "tatap-muka": "Tatap muka",
};

export type Consultant = {
  id: string;
  name: string;
  title: string;
  categories: readonly CategoryId[];
  experienceYears: number;
  rating: number;
  reviews: number;
  priceIdr: number;
  city: string;
  online: boolean;
  // Dapat ditemui langsung di kotanya (lokasi contoh). Tanpa nilai berarti hanya sesi jarak jauh.
  inPerson?: boolean;
  // true bila profil dibuat oleh konsultan sungguhan yang sudah diverifikasi admin. Tanpa nilai berarti profil contoh.
  real?: boolean;
  photoUrl?: string | null;
  bio: string;
  expertise: readonly string[];
  // Hari dalam seminggu (0 = Minggu) dan jam sesi (HH:MM, waktu setempat).
  days: readonly number[];
  slots: readonly string[];
  // Pengaturan penerimaan klien, tanggal cuti, batas harian, dan panduan pra-konsultasi dari konsultan.
  acceptingClients?: boolean;
  pauseNote?: string;
  blockedDates?: readonly string[];
  maxDailyBookings?: number;
  intakePrompt?: string;
  hasVerifiedDocs?: boolean;
};

// Seluruh profil adalah DATA CONTOH untuk demo. Bukan orang atau lembaga yang sebenarnya.
export const CONSULTANTS: readonly Consultant[] = [
  {
    id: "rina-kusuma",
    inPerson: true,
    name: "Rina Kusuma, M.M.",
    title: "Konsultan Keuangan UMKM",
    categories: ["keuangan"],
    experienceYears: 9,
    rating: 4.9,
    reviews: 214,
    priceIdr: 150000,
    city: "Makassar",
    online: true,
    bio: "Mendampingi usaha kecil merapikan arus kas, menghitung harga pokok, dan menyusun rencana pelunasan utang yang realistis.",
    expertise: ["Arus kas", "Harga pokok & margin", "Pembukuan sederhana", "Restrukturisasi utang"],
    days: [1, 2, 3, 4, 5],
    slots: ["09:00", "10:30", "13:00", "15:30"],
  },
  {
    id: "andi-fadli",
    inPerson: true,
    name: "Andi Fadli Rahman, S.E.",
    title: "Konsultan Pemasaran & Brand",
    categories: ["pemasaran", "digital"],
    experienceYears: 7,
    rating: 4.8,
    reviews: 168,
    priceIdr: 120000,
    city: "Makassar",
    online: true,
    bio: "Fokus membantu usaha kuliner dan fesyen menemukan pelanggan yang tepat, memperkuat identitas merek, dan menyusun kalender konten.",
    expertise: ["Positioning merek", "Konten media sosial", "Promosi lokal", "Program pelanggan setia"],
    days: [1, 2, 3, 4, 5, 6],
    slots: ["10:00", "13:30", "16:00", "19:30"],
  },
  {
    id: "dewi-lestari",
    inPerson: true,
    name: "Dewi Lestari, S.T.",
    title: "Konsultan Operasional & Rantai Pasok",
    categories: ["operasional"],
    experienceYears: 11,
    rating: 4.8,
    reviews: 132,
    priceIdr: 175000,
    city: "Surabaya",
    online: false,
    bio: "Berpengalaman merapikan alur produksi, pengelolaan stok, dan standar kerja untuk usaha manufaktur skala kecil dan menengah.",
    expertise: ["Manajemen stok", "SOP produksi", "Pengendalian kualitas", "Pemilihan pemasok"],
    days: [2, 3, 4, 5],
    slots: ["09:30", "11:00", "14:00"],
  },
  {
    id: "budi-santoso",
    inPerson: true,
    name: "Budi Santoso, MBA",
    title: "Konsultan Strategi & Ekspansi",
    categories: ["strategi", "keuangan"],
    experienceYears: 15,
    rating: 4.9,
    reviews: 187,
    priceIdr: 250000,
    city: "Jakarta",
    online: true,
    bio: "Membantu pemilik usaha yang siap tumbuh: menguji rencana cabang, menghitung titik impas, dan menyiapkan bahan pembicaraan dengan investor.",
    expertise: ["Rencana ekspansi", "Model bisnis", "Titik impas", "Persiapan pendanaan"],
    days: [1, 3, 5],
    slots: ["08:30", "11:00", "15:00", "20:00"],
  },
  {
    id: "siti-nurhaliza",
    inPerson: true,
    name: "Siti Nurhaliza Ramli, S.H.",
    title: "Konsultan Legalitas & Perizinan",
    categories: ["legalitas"],
    experienceYears: 8,
    rating: 4.7,
    reviews: 96,
    priceIdr: 130000,
    city: "Makassar",
    online: true,
    bio: "Membantu pelaku usaha memetakan NIB, izin produk, merek dagang, dan perjanjian kerja sama yang melindungi kedua belah pihak.",
    expertise: ["NIB & OSS", "Izin edar & halal", "Pendaftaran merek", "Perjanjian kemitraan"],
    days: [1, 2, 4, 5],
    slots: ["09:00", "11:30", "14:30"],
  },
  {
    id: "yoga-pratama",
    name: "Yoga Pratama",
    title: "Konsultan Bisnis Digital & Marketplace",
    categories: ["digital", "pemasaran"],
    experienceYears: 6,
    rating: 4.7,
    reviews: 141,
    priceIdr: 100000,
    city: "Bandung",
    online: true,
    bio: "Membantu usaha beralih ke penjualan online: menata etalase marketplace, mengukur efektivitas iklan, dan merapikan pencatatan pesanan.",
    expertise: ["Optimasi marketplace", "Iklan digital", "Google Maps bisnis", "Pencatatan pesanan"],
    days: [1, 2, 3, 4, 5, 6, 0],
    slots: ["10:00", "13:00", "16:30", "20:00"],
  },
  {
    id: "maya-anggraini",
    inPerson: true,
    name: "Maya Anggraini, M.Psi.",
    title: "Konsultan SDM & Budaya Kerja",
    categories: ["sdm"],
    experienceYears: 10,
    rating: 4.8,
    reviews: 119,
    priceIdr: 160000,
    city: "Yogyakarta",
    online: false,
    bio: "Mendampingi pemilik usaha menyusun uraian tugas, sistem penilaian kinerja yang adil, dan cara menjaga karyawan tetap bertahan.",
    expertise: ["Uraian tugas", "Penilaian kinerja", "Perekrutan", "Penyelesaian konflik tim"],
    days: [2, 3, 4, 6],
    slots: ["09:00", "10:30", "13:30"],
  },
  {
    id: "hendra-wijaya",
    inPerson: true,
    name: "Hendra Wijaya, S.Ak.",
    title: "Konsultan Pajak & Pembukuan UMKM",
    categories: ["keuangan", "legalitas"],
    experienceYears: 12,
    rating: 4.6,
    reviews: 203,
    priceIdr: 140000,
    city: "Semarang",
    online: true,
    bio: "Membantu pemilik usaha memahami kewajiban pajak, menyusun laporan keuangan sederhana, dan menyiapkan dokumen untuk pengajuan pembiayaan.",
    expertise: ["Pajak UMKM", "Laporan keuangan", "Dokumen pembiayaan", "Pemisahan keuangan pribadi"],
    days: [1, 2, 3, 4, 5],
    slots: ["08:00", "10:00", "14:00", "16:00"],
  },
  {
    id: "nurul-aini",
    name: "Nurul Aini, S.Pd.",
    title: "Konsultan Ide Usaha & Validasi Pasar",
    categories: ["strategi", "pemasaran"],
    experienceYears: 5,
    rating: 4.7,
    reviews: 88,
    priceIdr: 90000,
    city: "Makassar",
    online: true,
    bio: "Cocok untuk calon pengusaha: menguji ide dengan percobaan kecil, menemukan calon pembeli pertama, dan menghitung modal awal.",
    expertise: ["Validasi ide", "Riset pelanggan sederhana", "Modal awal", "Produk percobaan"],
    days: [1, 2, 3, 4, 5, 6],
    slots: ["09:00", "12:30", "15:00", "19:00"],
  },
  {
    id: "fajar-ramadhan",
    inPerson: true,
    name: "Fajar Ramadhan",
    title: "Konsultan Operasional Kuliner (F&B)",
    categories: ["operasional", "strategi"],
    experienceYears: 9,
    rating: 4.8,
    reviews: 157,
    priceIdr: 135000,
    city: "Medan",
    online: true,
    bio: "Berpengalaman mengelola dapur dan gerai makanan: standardisasi resep, pengendalian bahan baku, dan penjadwalan tim saat ramai.",
    expertise: ["Standardisasi resep", "Pengendalian bahan baku", "Tata letak dapur", "Menu & harga"],
    days: [2, 3, 4, 5, 6],
    slots: ["10:00", "14:00", "17:00"],
  },
];

export function findConsultant(id: string): Consultant | undefined {
  return CONSULTANTS.find((consultant) => consultant.id === id);
}

export function consultantsByCategory(category: CategoryId): readonly Consultant[] {
  return CONSULTANTS.filter((consultant) => consultant.categories.includes(category));
}

export function formatRupiah(value: number): string {
  return `Rp${value.toLocaleString("id-ID")}`;
}

export function initials(name: string): string {
  const words = name.replace(/,.*$/, "").split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("");
}

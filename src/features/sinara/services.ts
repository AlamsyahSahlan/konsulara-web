import type { CategoryId } from "@/features/sinara/categories";
import type { Consultant } from "@/features/sinara/consultants";

export type ServiceItem = {
  id: string;
  title: string;
  consultantId: string;
  category: CategoryId;
  priceIdr: number;
  leadTimeDays: number;
  summary: string;
  deliverables: readonly string[];
  needs: readonly string[];
  published?: boolean;
  consultant?: Consultant;
};

// Padanan "Aloshop": jasa siap pesan dari konsultan. Seluruh item, tarif, dan waktu pengerjaan adalah DATA CONTOH untuk demo.
export const SERVICES: readonly ServiceItem[] = [
  {
    id: "laporan-keuangan-sederhana", consultantId: "hendra-wijaya", category: "keuangan", priceIdr: 350000, leadTimeDays: 3,
    title: "Laporan Keuangan Sederhana Bulanan",
    summary: "Catatan pemasukan dan pengeluaran sebulan dirapikan menjadi laporan laba rugi dan arus kas yang mudah dibaca.",
    deliverables: ["Laporan laba rugi sederhana", "Ringkasan arus kas bulan itu", "Catatan temuan dan saran perbaikan pencatatan"],
    needs: ["Catatan penjualan dan pengeluaran sebulan (boleh berupa foto nota atau spreadsheet)"],
  },
  {
    id: "hitung-ulang-harga-pokok", consultantId: "rina-kusuma", category: "keuangan", priceIdr: 300000, leadTimeDays: 4,
    title: "Hitung Ulang Harga Pokok dan Harga Jual",
    summary: "Biaya sepuluh produk andalan dihitung ulang, lalu harga jual disusun agar menutup biaya dan margin yang diinginkan.",
    deliverables: ["Tabel harga pokok per produk", "Rekomendasi harga jual dan margin", "Catatan produk yang berisiko rugi"],
    needs: ["Daftar bahan, takaran, dan harga beli", "Biaya tetap bulanan"],
  },
  {
    id: "pendampingan-nib", consultantId: "siti-nurhaliza", category: "legalitas", priceIdr: 400000, leadTimeDays: 5,
    title: "Pendampingan Pengurusan NIB",
    summary: "Panduan langkah demi langkah menyiapkan data dan mengajukan NIB, termasuk memilih bidang usaha yang sesuai.",
    deliverables: ["Daftar dokumen dan data yang disiapkan", "Pendampingan pengisian pengajuan", "Daftar izin tambahan yang perlu dicek untuk produkmu"],
    needs: ["Data identitas pemilik", "Gambaran kegiatan usaha dan alamat usaha"],
  },
  {
    id: "pemeriksaan-awal-merek", consultantId: "siti-nurhaliza", category: "legalitas", priceIdr: 250000, leadTimeDays: 3,
    title: "Pemeriksaan Awal Nama Merek",
    summary: "Pengecekan awal apakah nama merek yang kamu pilih berpotensi bentrok, beserta langkah umum perlindungannya.",
    deliverables: ["Hasil pemeriksaan awal nama", "Saran penyesuaian nama bila perlu", "Langkah umum pendaftaran merek"],
    needs: ["Nama merek yang dipilih", "Jenis produk atau jasa"],
  },
  {
    id: "draf-perjanjian-kerja-sama", consultantId: "siti-nurhaliza", category: "legalitas", priceIdr: 500000, leadTimeDays: 5,
    title: "Draf Perjanjian Kerja Sama Sederhana",
    summary: "Draf perjanjian kerja sama usaha yang disesuaikan dengan kesepakatanmu, siap dibahas dengan mitra.",
    deliverables: ["Draf perjanjian tertulis", "Daftar poin yang perlu disepakati", "Satu kali revisi setelah dibahas"],
    needs: ["Gambaran kerja sama, kontribusi, dan pembagian hasil"],
  },
  {
    id: "audit-toko-marketplace", consultantId: "yoga-pratama", category: "digital", priceIdr: 275000, leadTimeDays: 4,
    title: "Audit Toko Marketplace 10 Produk Andalan",
    summary: "Foto, judul, deskripsi, dan harga sepuluh produk andalan dibandingkan dengan pesaing, lalu diberi saran perbaikan.",
    deliverables: ["Skor dan catatan per produk", "Contoh judul dan deskripsi yang diperbaiki", "Prioritas perbaikan dua minggu pertama"],
    needs: ["Tautan toko atau tangkapan layar produk"],
  },
  {
    id: "kalender-konten-bulanan", consultantId: "andi-fadli", category: "pemasaran", priceIdr: 325000, leadTimeDays: 5,
    title: "Kalender Konten Media Sosial 1 Bulan",
    summary: "Rencana konten empat minggu: topik, jenis konten, dan ajakan membeli, disesuaikan dengan pelanggan yang kamu tuju.",
    deliverables: ["Kalender konten 4 minggu", "Contoh caption untuk 6 konten", "Panduan mengukur konten yang efektif"],
    needs: ["Gambaran produk dan pelanggan", "Akun media sosial yang dipakai"],
  },
  {
    id: "sop-tiga-proses-inti", consultantId: "dewi-lestari", category: "operasional", priceIdr: 450000, leadTimeDays: 6,
    title: "Penyusunan 3 SOP Proses Inti",
    summary: "Tiga proses yang paling sering bermasalah dituliskan menjadi SOP singkat yang bisa dipakai tim langsung.",
    deliverables: ["Tiga dokumen SOP", "Daftar periksa harian", "Saran cara melatih tim memakainya"],
    needs: ["Daftar proses yang ingin dirapikan", "Gambaran alur kerja saat ini"],
  },
  {
    id: "uraian-tugas-dan-target", consultantId: "maya-anggraini", category: "sdm", priceIdr: 400000, leadTimeDays: 5,
    title: "Uraian Tugas dan Target untuk Tim",
    summary: "Pembagian tugas dan ukuran keberhasilan yang jelas untuk setiap posisi di timmu.",
    deliverables: ["Uraian tugas tiap posisi", "Satu ukuran keberhasilan per posisi", "Format pertemuan satu lawan satu bulanan"],
    needs: ["Daftar posisi dan tugas yang dijalankan sekarang"],
  },
  {
    id: "rencana-uji-ide-14-hari", consultantId: "nurul-aini", category: "strategi", priceIdr: 275000, leadTimeDays: 4,
    title: "Rencana Uji Ide Usaha 14 Hari",
    summary: "Rencana percobaan kecil untuk menguji apakah ide usahamu diminati sebelum mengeluarkan modal besar.",
    deliverables: ["Rencana uji 14 hari", "Daftar pertanyaan untuk calon pembeli", "Cara membaca hasil dan memutuskan langkah berikutnya"],
    needs: ["Gambaran ide, calon pembeli, dan modal yang tersedia"],
  },
  {
    id: "kajian-awal-buka-cabang", consultantId: "budi-santoso", category: "strategi", priceIdr: 750000, leadTimeDays: 7,
    title: "Kajian Awal Kelayakan Buka Cabang",
    summary: "Perhitungan titik impas dan kesiapan operasional sebelum kamu menandatangani sewa atau kontrak cabang baru.",
    deliverables: ["Perhitungan titik impas cabang", "Daftar kesiapan operasional", "Rekomendasi lanjut, tunda, atau ubah rencana"],
    needs: ["Laporan penjualan dan biaya gerai pertama", "Rencana lokasi dan biaya cabang"],
  },
  {
    id: "standardisasi-resep-menu", consultantId: "fajar-ramadhan", category: "operasional", priceIdr: 425000, leadTimeDays: 6,
    title: "Standardisasi Resep dan Perhitungan Menu",
    summary: "Resep dan takaran dibakukan agar rasa konsisten, lalu biaya per porsi dihitung untuk menyusun menu dan harga.",
    deliverables: ["Kartu resep terstandar", "Biaya per porsi tiap menu", "Saran menu yang dipertahankan atau disederhanakan"],
    needs: ["Daftar menu, bahan, dan takaran yang biasa dipakai"],
  },
];

export function findService(id: string): ServiceItem | undefined {
  return SERVICES.find((service) => service.id === id);
}

export function servicesByConsultant(consultantId: string): readonly ServiceItem[] {
  return SERVICES.filter((service) => service.consultantId === consultantId);
}

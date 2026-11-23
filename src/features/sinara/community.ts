import type { CategoryId } from "@/features/sinara/categories";
import { findCategory } from "@/features/sinara/categories";
import { isCrisisMessage } from "@/features/sinara/chat-engine";

export type CommunityAnswer = { id: string; consultantId: string; text: string; createdAt: string };
export type CommunityQuestion = {
  id: string;
  title: string;
  body: string;
  category: CategoryId;
  askedBy: string;
  createdAt: string;
  answers: readonly CommunityAnswer[];
};

export const QUESTION_LIMITS = { title: [10, 120], body: [20, 800], name: [2, 40], answer: [20, 1200] } as const;

// Pertanyaan dan jawaban bawaan ini adalah contoh untuk demo. Pertanyaan pengguna sungguhan disimpan di server.
export const SEED_QUESTIONS: readonly CommunityQuestion[] = [
  {
    id: "uang-usaha-dan-pribadi-tercampur", category: "keuangan", askedBy: "Pemilik toko kelontong (contoh)", createdAt: "2026-10-20T08:30:00.000Z",
    title: "Uang usaha dan uang pribadi sudah tercampur, mulai merapikan dari mana?",
    body: "Selama tiga tahun saya memakai satu dompet untuk semuanya. Sekarang saya tidak tahu usaha ini untung atau tidak. Langkah pertama apa yang paling masuk akal?",
    answers: [
      { id: "a1", consultantId: "rina-kusuma", createdAt: "2026-10-20T11:00:00.000Z", text: "Mulai dari memisahkan rekening dulu, walau hanya satu rekening khusus usaha. Lalu tetapkan gaji bulanan untuk diri sendiri dan ambil uang hanya sebesar itu. Catat semua pemasukan dan pengeluaran selama 30 hari tanpa dikecualikan, nanti polanya akan terlihat." },
      { id: "a2", consultantId: "hendra-wijaya", createdAt: "2026-10-20T15:40:00.000Z", text: "Tambahan: simpan semua nota dan bukti transfer di satu tempat. Untuk pembukuan awal, spreadsheet sederhana dengan kolom tanggal, keterangan, masuk, keluar, dan saldo sudah cukup. Yang penting konsisten, bukan canggih." },
    ],
  },
  {
    id: "harga-naik-pelanggan-berkurang", category: "pemasaran", askedBy: "Pemilik kedai kopi (contoh)", createdAt: "2026-10-19T09:10:00.000Z",
    title: "Setelah menaikkan harga, pelanggan berkurang. Harus bagaimana?",
    body: "Bahan baku naik jadi saya naikkan harga sedikit, tetapi penjualan turun. Apakah harga harus dikembalikan?",
    answers: [
      { id: "a1", consultantId: "andi-fadli", createdAt: "2026-10-19T12:20:00.000Z", text: "Jangan langsung dikembalikan. Cek dulu pelanggan mana yang pergi: yang baru atau yang lama. Bila pelanggan lama bertahan, kemungkinan masalahnya di cara menyampaikan kenaikan. Coba tambahkan nilai yang terlihat, misalnya ukuran, kualitas, atau bonus kecil, supaya harga baru terasa wajar." },
      { id: "a2", consultantId: "nurul-aini", createdAt: "2026-10-19T17:05:00.000Z", text: "Uji dengan skala kecil: tawarkan dua pilihan paket, satu hemat dan satu lengkap. Dari pilihan pelanggan Anda akan tahu batas harga yang masih diterima tanpa mengubah seluruh daftar harga." },
    ],
  },
  {
    id: "bahan-baku-sering-terbuang", category: "operasional", askedBy: "Pemilik rumah makan (contoh)", createdAt: "2026-10-18T07:45:00.000Z",
    title: "Bahan baku sering terbuang karena tidak terpakai, bagaimana mengurangi?",
    body: "Setiap minggu ada sayur dan daging yang akhirnya dibuang. Saya belanja berdasarkan perkiraan saja.",
    answers: [
      { id: "a1", consultantId: "fajar-ramadhan", createdAt: "2026-10-18T10:30:00.000Z", text: "Catat jumlah porsi terjual per menu selama dua minggu, lalu belanja berdasarkan rata-rata itu, bukan perkiraan. Terapkan aturan bahan yang lebih dulu masuk dipakai lebih dulu, dan jadikan bahan yang hampir habis masa pakainya sebagai menu harian khusus." },
      { id: "a2", consultantId: "dewi-lestari", createdAt: "2026-10-18T14:10:00.000Z", text: "Tetapkan juga batas stok minimum untuk bahan yang cepat habis. Dengan begitu Anda tahu kapan perlu memesan ulang tanpa menumpuk bahan yang jarang dipakai." },
    ],
  },
  {
    id: "karyawan-sering-terlambat", category: "sdm", askedBy: "Pemilik toko pakaian (contoh)", createdAt: "2026-10-17T08:00:00.000Z",
    title: "Karyawan sering datang terlambat, apa yang sebaiknya saya lakukan?",
    body: "Sudah beberapa kali saya tegur secara lisan, tetapi kejadiannya berulang. Saya khawatir kalau terlalu tegas mereka keluar.",
    answers: [
      { id: "a1", consultantId: "maya-anggraini", createdAt: "2026-10-17T11:30:00.000Z", text: "Bicarakan empat mata dan tanyakan penyebabnya dulu, karena alasannya bisa berbeda-beda. Setelah itu tuliskan aturan jam kerja dan konsekuensinya secara jelas, lalu sampaikan ke seluruh tim agar adil. Catat pelanggaran dan perbaikan agar pembicaraan berikutnya berdasarkan fakta." },
    ],
  },
  {
    id: "izin-jualan-makanan-rumahan", category: "legalitas", askedBy: "Penjual kue rumahan (contoh)", createdAt: "2026-10-16T09:30:00.000Z",
    title: "Jualan makanan rumahan, izin apa yang perlu dicek lebih dulu?",
    body: "Saya baru mulai menjual kue lewat media sosial dan ingin usaha saya resmi. Mulai dari mana?",
    answers: [
      { id: "a1", consultantId: "siti-nurhaliza", createdAt: "2026-10-16T13:00:00.000Z", text: "Mulailah dari identitas usaha (NIB) lewat sistem perizinan berusaha terintegrasi. Untuk makanan, biasanya ada izin atau sertifikasi tambahan, misalnya izin edar dan sertifikasi halal, tergantung jenis produk. Persyaratannya bisa berubah, jadi periksa informasi resmi terbaru atau konsultasikan agar tidak salah urus." },
    ],
  },
  {
    id: "toko-marketplace-pesanan-sedikit", category: "digital", askedBy: "Penjual aksesori online (contoh)", createdAt: "2026-10-15T10:00:00.000Z",
    title: "Toko di marketplace sudah setahun tapi pesanan masih sedikit",
    body: "Produk sudah banyak dan harga bersaing, tetapi pesanan masuk hanya satu-dua per hari. Apa yang perlu saya cek?",
    answers: [
      { id: "a1", consultantId: "yoga-pratama", createdAt: "2026-10-15T13:45:00.000Z", text: "Periksa lima produk terlaris pesaing: foto, judul, deskripsi, dan ulasan. Biasanya selisih terbesar ada di foto utama dan judul. Perbaiki sepuluh produk andalan dulu, jangan semuanya, lalu bandingkan jumlah pengunjung dan pesanan sebelum dan sesudah selama dua minggu." },
    ],
  },
  {
    id: "kapan-waktu-tepat-buka-cabang", category: "strategi", askedBy: "Pemilik laundry (contoh)", createdAt: "2026-10-14T08:20:00.000Z",
    title: "Usaha sedang lancar, kapan waktu yang tepat membuka cabang?",
    body: "Gerai pertama ramai dan antrean sering panjang. Apakah ini tanda saya sudah siap membuka cabang?",
    answers: [
      { id: "a1", consultantId: "budi-santoso", createdAt: "2026-10-14T12:10:00.000Z", text: "Ramai belum tentu siap. Pastikan gerai pertama untung secara konsisten, prosesnya sudah tertulis sehingga bisa dijalankan orang lain, dan Anda tahu titik impas cabang baru sebelum menandatangani sewa. Bila ketiganya belum jelas, perkuat gerai pertama dulu." },
    ],
  },
  {
    id: "menguji-ide-usaha-modal-terbatas", category: "strategi", askedBy: "Calon pengusaha (contoh)", createdAt: "2026-10-13T09:00:00.000Z",
    title: "Modal terbatas, bagaimana menguji ide usaha tanpa risiko besar?",
    body: "Saya punya ide jualan bekal sehat untuk pekerja kantoran tetapi takut rugi kalau langsung produksi banyak.",
    answers: [
      { id: "a1", consultantId: "nurul-aini", createdAt: "2026-10-13T11:20:00.000Z", text: "Coba sistem pre-order kecil: tawarkan ke 20 calon pembeli, kumpulkan pesanan dan pembayaran dulu, baru produksi. Dari situ Anda belajar harga yang diterima, menu yang disukai, dan biaya sebenarnya, tanpa menumpuk stok." },
    ],
  },
  {
    id: "pelanggan-grosir-telat-bayar", category: "keuangan", askedBy: "Pemasok bahan kue (contoh)", createdAt: "2026-10-12T08:40:00.000Z",
    title: "Pelanggan grosir sering telat bayar, bagaimana menagih dengan sopan?",
    body: "Beberapa pelanggan tetap suka menunda pembayaran. Saya sungkan menagih karena takut mereka berhenti membeli.",
    answers: [
      { id: "a1", consultantId: "rina-kusuma", createdAt: "2026-10-12T12:00:00.000Z", text: "Atur syarat pembayaran sejak awal dan tuliskan di tagihan. Kirim pengingat sebelum jatuh tempo, bukan setelahnya. Nada yang ramah tetapi jelas biasanya cukup. Untuk pelanggan yang berulang menunggak, pertimbangkan batas tempo atau bayar di muka." },
    ],
  },
  {
    id: "pesaing-jual-lebih-murah", category: "strategi", askedBy: "Pemilik toko kue (contoh)", createdAt: "2026-10-11T09:15:00.000Z",
    title: "Pesaing menjual lebih murah, apakah saya harus ikut menurunkan harga?",
    body: "Ada toko baru di dekat saya dengan harga lebih murah. Pelanggan mulai membanding-bandingkan.",
    answers: [
      { id: "a1", consultantId: "budi-santoso", createdAt: "2026-10-11T12:30:00.000Z", text: "Perang harga jarang menguntungkan usaha kecil. Hitung dulu harga pokok Anda; bila terlalu tipis, ikut turun justru berbahaya. Cari pembeda yang tidak bisa disaingi dengan harga: rasa, layanan, kecepatan, atau kedekatan dengan pelanggan." },
      { id: "a2", consultantId: "andi-fadli", createdAt: "2026-10-11T16:00:00.000Z", text: "Komunikasikan pembeda itu dengan jelas di etalase dan media sosial, supaya pelanggan tahu alasan harga Anda berbeda." },
    ],
  },
  {
    id: "bingung-membuat-konten-promosi", category: "pemasaran", askedBy: "Pemilik butik (contoh)", createdAt: "2026-10-10T07:50:00.000Z",
    title: "Bingung membuat konten promosi setiap hari, apakah harus setiap hari?",
    body: "Saya merasa lelah memikirkan konten. Padahal hasilnya belum terlihat. Perlukah posting tiap hari?",
    answers: [
      { id: "a1", consultantId: "andi-fadli", createdAt: "2026-10-10T10:40:00.000Z", text: "Tidak harus tiap hari. Lebih baik tiga konten per minggu yang konsisten daripada setiap hari lalu berhenti. Siapkan kerangka mingguan: satu konten produk, satu konten cerita atau proses, satu konten ajakan membeli. Lihat konten mana yang paling banyak ditanggapi, lalu perbanyak jenis itu." },
    ],
  },
  {
    id: "nama-usaha-dipakai-orang-lain", category: "legalitas", askedBy: "Pemilik usaha minuman (contoh)", createdAt: "2026-10-09T08:00:00.000Z",
    title: "Nama usaha saya dipakai orang lain, apa langkah awalnya?",
    body: "Ada usaha lain di kota berbeda memakai nama yang hampir sama dengan merek saya. Saya belum mendaftarkan merek.",
    answers: [
      { id: "a1", consultantId: "siti-nurhaliza", createdAt: "2026-10-09T11:15:00.000Z", text: "Kumpulkan bukti sejak kapan Anda memakai nama itu: foto, nota, unggahan media sosial. Periksa apakah nama tersebut sudah terdaftar sebagai merek. Pendaftaran merek umumnya menjadi dasar perlindungan yang kuat, jadi sebaiknya segera dibahas dengan konsultan legalitas sebelum mengambil tindakan apa pun." },
    ],
  },
  {
    id: "perlukah-sop-untuk-usaha-kecil", category: "operasional", askedBy: "Pemilik bengkel (contoh)", createdAt: "2026-10-08T09:30:00.000Z",
    title: "Perlukah usaha kecil punya SOP tertulis?",
    body: "Karyawan saya hanya tiga orang. Rasanya SOP itu hanya untuk perusahaan besar. Benarkah?",
    answers: [
      { id: "a1", consultantId: "dewi-lestari", createdAt: "2026-10-08T13:20:00.000Z", text: "Justru berguna di usaha kecil karena hasil kerja jadi konsisten dan Anda tidak harus mengawasi semuanya. Mulai dari satu proses yang paling sering bermasalah, tulis lima sampai sepuluh langkah singkat, lalu uji coba." },
    ],
  },
];

export function isNonEmpty(text: string, [min, max]: readonly [number, number]): boolean {
  const length = text.trim().length;
  return length >= min && length <= max;
}

export type QuestionDraft = { title: string; body: string; category: CategoryId; askedBy: string };

export function validateQuestion(draft: QuestionDraft): string | null {
  if (!isNonEmpty(draft.title, QUESTION_LIMITS.title)) return `Judul pertanyaan ${QUESTION_LIMITS.title[0]}-${QUESTION_LIMITS.title[1]} karakter.`;
  if (!isNonEmpty(draft.body, QUESTION_LIMITS.body)) return `Isi pertanyaan ${QUESTION_LIMITS.body[0]}-${QUESTION_LIMITS.body[1]} karakter.`;
  if (!isNonEmpty(draft.askedBy, QUESTION_LIMITS.name)) return `Nama tampilan ${QUESTION_LIMITS.name[0]}-${QUESTION_LIMITS.name[1]} karakter.`;
  if (!findCategory(draft.category)) return "Pilih bidang masalah.";
  if (isCrisisMessage(`${draft.title} ${draft.body}`)) return "crisis";
  return null;
}

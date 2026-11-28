export type AgentId = "manager" | "research" | "analytics" | "marketing" | "document" | "review";

export type AgentDefinition = {
  id: AgentId;
  name: string;
  role: string;
  responsibilities: readonly string[];
  status: "not_implemented";
};

// ID teknis tetap; nama dan peran mengikuti produk Konsulara.
export const AGENTS: readonly AgentDefinition[] = [
  {
    id: "manager",
    name: "ARA Pengarah",
    role: "Pengarah",
    responsibilities: [
      "Mencocokkan hasil diagnosa dengan konsultan yang sesuai",
      "Mempertimbangkan bidang, rating, dan ketersediaan jadwal",
      "Meminta klarifikasi bila cerita masalah belum jelas",
    ],
    status: "not_implemented",
  },
  {
    id: "research",
    name: "DIKA Diagnosa",
    role: "Diagnosa masalah",
    responsibilities: [
      "Mengenali bidang masalah bisnis dari cerita pengguna",
      "Menilai keyakinan dan urgensi",
      "Menyebut kemungkinan penyebab dan langkah awal, bukan penilaian profesional",
    ],
    status: "not_implemented",
  },
  {
    id: "analytics",
    name: "CHIKA Chat",
    role: "Chat",
    responsibilities: [
      "Tanya-jawab awal dengan bahasa sederhana",
      "Menjawab pesan krisis dengan pesan dukungan, tanpa diagnosa bisnis",
      "Serah-terima ke konsultan manusia",
    ],
    status: "not_implemented",
  },
  {
    id: "marketing",
    name: "PROMA Promosi",
    role: "Promosi jasa (khusus konsultan)",
    responsibilities: [
      "Membantu konsultan terverifikasi menyusun judul, caption Instagram, dan pesan WhatsApp di Portal Konsultan",
      "Tidak membuat testimoni palsu atau janji hasil usaha",
    ],
    status: "not_implemented",
  },
  {
    id: "document",
    name: "LAPA Laporan",
    role: "Ringkasan sesi & bukti PDF",
    responsibilities: [
      "Menyusun ringkasan catatan hasil sesi konsultasi 60 menit",
      "Menyiapkan dokumen tagihan dan kuitansi pembayaran format PDF",
      "Mempertahankan jejak asumsi dan batasan hasil diagnosa",
    ],
    status: "not_implemented",
  },
  {
    id: "review",
    name: "JADI Jadwal",
    role: "Penjadwalan",
    responsibilities: [
      "Menampilkan slot kosong dan langsung mengunci jam saat janji dikirim agar tidak bentrok",
      "Membuka kembali jam otomatis bila ditolak, dibatalkan, atau lewat batas bayar 1 jam",
    ],
    status: "not_implemented",
  },
];

export function findAgent(id: string): AgentDefinition | undefined {
  return AGENTS.find((agent) => agent.id === id);
}

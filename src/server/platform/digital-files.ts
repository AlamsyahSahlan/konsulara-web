import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

import { findDigitalFile, type DigitalFormat } from "@/features/sinara/products";
import { getDb, row } from "@/server/platform/db";

type Block = { t: "h1" | "h2" | "p" | "li" | "note" | "gap" | "break"; text?: string };

const h1 = (text: string): Block => ({ t: "h1", text });
const h2 = (text: string): Block => ({ t: "h2", text });
const p = (text: string): Block => ({ t: "p", text });
const li = (text: string): Block => ({ t: "li", text });
const note = (text: string): Block => ({ t: "note", text });
const gap: Block = { t: "gap" };
const pageBreak: Block = { t: "break" };

const PANDUAN: Block[] = [
  h1("Panduan Mulai Usaha dari Nol"), p("Toko Konsulara. Panduan enam langkah untuk pemilik usaha yang baru mulai. Setiap langkah dilengkapi contoh angka dan hal yang perlu kamu kerjakan."), gap,
  h2("Langkah 1. Kenali pelanggan dan masalahnya"),
  p("Usaha yang bertahan menjawab masalah yang nyata. Sebelum membuat produk, tulis siapa pelangganmu dan masalah apa yang mereka rasakan."),
  li("Tulis satu kalimat: 'Saya membantu [siapa] yang kesulitan [masalah] dengan [produk saya].'"),
  li("Tanyakan kepada lima calon pelanggan: apa yang paling merepotkan, dan berapa yang sudah mereka bayar untuk mengatasinya."),
  li("Jika tiga dari lima menyebut masalah yang sama, itu tanda masalahnya layak dijawab."),
  gap,
  h2("Langkah 2. Hitung modal dan harga jual"),
  p("Harga jual yang tepat menutup semua biaya dan menyisakan laba. Jangan hanya melihat harga bahan."),
  li("Harga pokok = biaya bahan + tenaga kerja + kemasan + biaya lain per satu produk."),
  li("Contoh: bahan Rp8.000 + kemasan Rp2.000 + tenaga Rp3.000 = harga pokok Rp13.000."),
  li("Jika ingin laba 40 persen dari harga jual, harga jual = 13.000 : 0,6 = sekitar Rp21.700. Bulatkan menjadi Rp22.000."),
  li("Bandingkan dengan harga pesaing. Jika jauh lebih mahal, cari tahu nilai tambah apa yang membenarkannya."),
  gap,
  h2("Langkah 3. Urus legalitas dasar"),
  p("Legalitas membuat usaha lebih dipercaya dan memudahkan kerja sama atau pengajuan modal."),
  li("Nomor Induk Berusaha (NIB) diurus gratis lewat situs OSS milik pemerintah."),
  li("Siapkan KTP, NPWP, alamat usaha, dan bidang usaha (KBLI) yang paling sesuai."),
  li("Cek nama merek sebelum dicetak ke kemasan agar tidak bentrok dengan merek lain."),
  gap,
  h2("Langkah 4. Catat keuangan sejak hari pertama"),
  p("Banyak usaha kecil tampak ramai tetapi tidak punya laba karena uang usaha dan uang pribadi tercampur."),
  li("Pisahkan rekening atau dompet usaha dari pribadi."),
  li("Catat setiap pemasukan dan pengeluaran pada hari yang sama. Tiga menit per hari sudah cukup."),
  li("Setiap akhir pekan, hitung total masuk dikurangi total keluar. Itu laba kasar mingguanmu."),
  li("Gaji dirimu sendiri dengan jumlah tetap, jangan mengambil uang kas sesuka hati."),
  gap,
  h2("Langkah 5. Dapatkan penjualan pertama"),
  p("Penjualan pertama biasanya datang dari orang yang sudah kamu kenal, bukan dari iklan."),
  li("Tawarkan langsung kepada 20 orang terdekat dan tanyakan kesan mereka setelah mencoba."),
  li("Foto produk dengan cahaya jendela dan latar bersih. Itu sudah cukup untuk awal."),
  li("Minta satu ulasan atau foto dari setiap pembeli dan pakai sebagai bukti pada unggahanmu."),
  li("Catat dari mana tiap pembeli datang supaya kamu tahu saluran mana yang berhasil."),
  gap,
  h2("Langkah 6. Pelajari angka dan tingkatkan"),
  p("Setelah ada penjualan, lihat angka sebulan sekali dan ambil satu keputusan perbaikan."),
  li("Laba bulanan = total penjualan dikurangi harga pokok dan biaya tetap."),
  li("Titik impas = biaya tetap dibagi laba per produk. Contoh: biaya tetap Rp600.000, laba per produk Rp9.000, maka titik impas sekitar 67 produk per bulan."),
  li("Naikkan penjualan atau turunkan biaya, pilih satu dulu lalu ukur hasilnya bulan berikutnya."),
  pageBreak,
  h1("Daftar Periksa 30 Hari Pertama"),
  h2("Minggu 1: Fondasi"), li("Tulis kalimat masalah dan pelanggan."), li("Wawancarai lima calon pelanggan."), li("Hitung harga pokok dan harga jual."),
  h2("Minggu 2: Siap jualan"), li("Buat NIB dan cek nama merek."), li("Siapkan rekening atau dompet usaha."), li("Foto produk dan tulis deskripsi."),
  h2("Minggu 3: Jualan pertama"), li("Tawarkan ke 20 orang terdekat."), li("Catat setiap penjualan di buku kas."), li("Kumpulkan ulasan pembeli."),
  h2("Minggu 4: Evaluasi"), li("Hitung laba bulan pertama."), li("Pilih satu saluran penjualan yang paling berhasil."), li("Tentukan target penjualan bulan kedua."),
  gap, note("Panduan ini berisi contoh umum untuk belajar. Angka dan aturan dapat berbeda di tiap usaha dan daerah."),
];

const DOKUMEN: Block[] = [
  h1("Paket Dokumen Usaha Siap Pakai"), p("Toko Konsulara. Empat dokumen contoh. Ganti bagian dalam tanda [kurung siku] dengan data usahamu."), gap,
  note("Catatan: dokumen ini contoh umum, bukan nasihat hukum. Untuk perjanjian bernilai besar, minta konsultan hukum memeriksanya."), pageBreak,

  h1("1. Surat Penawaran"),
  p("[Kota], [tanggal]"), p("Kepada Yth. [Nama penerima], [Jabatan/Perusahaan]"), gap,
  p("Perihal: Penawaran [nama produk atau jasa]"), gap,
  p("Dengan hormat, kami [nama usaha] bergerak di bidang [bidang usaha]. Melalui surat ini kami menawarkan [nama produk atau jasa] dengan rincian berikut."),
  li("Produk atau jasa: [uraian singkat]"), li("Jumlah: [jumlah dan satuan]"), li("Harga: Rp[harga] per [satuan], belum termasuk [pajak atau ongkos kirim]"),
  li("Waktu pengerjaan atau pengiriman: [jumlah] hari kerja setelah pembayaran"), li("Masa berlaku penawaran: [jumlah] hari sejak surat ini"), li("Pembayaran: [transfer ke rekening / tunai / termin]"), gap,
  p("Besar harapan kami penawaran ini dapat diterima. Silakan hubungi [nama] di [nomor telepon] bila ada pertanyaan."), gap,
  p("Hormat kami,"), gap, gap, p("[Nama pemilik usaha]"), p("[Nama usaha]"), pageBreak,

  h1("2. Kuitansi Pembayaran"),
  p("Nomor: [nomor kuitansi]"), gap,
  li("Telah diterima dari: [nama pembayar]"), li("Uang sejumlah: Rp[angka] ([terbilang] rupiah)"), li("Untuk pembayaran: [uraian, misalnya pesanan nomor ...]"), li("Metode pembayaran: [tunai / transfer / dompet digital]"), gap,
  p("[Kota], [tanggal]"), p("Penerima,"), gap, gap, p("[Nama penerima]"), p("[Nama usaha]"), gap,
  note("Simpan satu salinan untuk pembukuan dan berikan satu salinan kepada pembayar. Untuk nilai tertentu, tambahkan meterai sesuai aturan yang berlaku."), pageBreak,

  h1("3. Perjanjian Kerja Sama Sederhana"),
  p("Pada hari ini, [hari], tanggal [tanggal], di [kota], yang bertanda tangan di bawah ini:"),
  li("Pihak Pertama: [nama], [jabatan], beralamat di [alamat]."), li("Pihak Kedua: [nama], [jabatan], beralamat di [alamat]."), gap,
  p("Kedua pihak sepakat melakukan kerja sama dengan ketentuan berikut."),
  h2("Pasal 1. Ruang lingkup"), p("Pihak Pertama [uraian peran dan pekerjaan]. Pihak Kedua [uraian peran dan pekerjaan]."),
  h2("Pasal 2. Jangka waktu"), p("Kerja sama berlaku [jumlah] bulan sejak tanggal ditandatangani dan dapat diperpanjang atas kesepakatan tertulis."),
  h2("Pasal 3. Pembayaran atau bagi hasil"), p("[Tulis nilai, jadwal pembayaran, atau persentase bagi hasil dengan jelas.]"),
  h2("Pasal 4. Hak dan kewajiban"), li("Masing-masing pihak menjalankan tugasnya dengan itikad baik."), li("Kerahasiaan data pelanggan dan harga dijaga kedua pihak."), li("Perubahan isi perjanjian dilakukan secara tertulis dan disetujui kedua pihak."),
  h2("Pasal 5. Penyelesaian perselisihan"), p("Perselisihan diselesaikan dengan musyawarah. Bila tidak tercapai, kedua pihak menempuh jalur sesuai hukum yang berlaku di [kota]."),
  h2("Pasal 6. Pengakhiran"), p("Salah satu pihak dapat mengakhiri kerja sama dengan pemberitahuan tertulis [jumlah] hari sebelumnya."), gap,
  p("Pihak Pertama,"), gap, gap, p("[Nama]"), gap, p("Pihak Kedua,"), gap, gap, p("[Nama]"), pageBreak,

  h1("4. Surat Pengingat Pembayaran"),
  p("[Kota], [tanggal]"), p("Kepada Yth. [Nama pelanggan]"), gap, p("Perihal: Pengingat pembayaran invoice [nomor invoice]"), gap,
  p("Dengan hormat, kami mengingatkan bahwa pembayaran untuk [uraian pesanan] sebesar Rp[jumlah] dengan jatuh tempo [tanggal] belum kami terima."),
  p("Mohon konfirmasi bila pembayaran sudah dilakukan dan kirimkan bukti transfernya. Bila ada kendala, silakan hubungi kami di [nomor telepon] agar dapat dicari jalan keluar bersama."),
  p("Terima kasih atas perhatian dan kerja samanya."), gap, p("Hormat kami,"), gap, gap, p("[Nama pemilik usaha]"), p("[Nama usaha]"),
];

function sanitize(text: string): string {
  return text.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "-");
}

function wrap(font: PDFFont, text: string, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of sanitize(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

async function renderPdf(title: string, blocks: readonly Block[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor("Toko Konsulara");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [width, height] = [595, 842];
  const margin = 56;
  const ink = rgb(0.07, 0.2, 0.35);
  let page = doc.addPage([width, height]);
  let y = height - margin;
  const ensure = (need: number) => { if (y - need < margin) { page = doc.addPage([width, height]); y = height - margin; } };

  for (const block of blocks) {
    if (block.t === "break") { page = doc.addPage([width, height]); y = height - margin; continue; }
    if (block.t === "gap") { y -= 10; continue; }
    const text = block.text ?? "";
    const style = {
      h1: { font: bold, size: 20, color: ink, indent: 0, after: 10 },
      h2: { font: bold, size: 13, color: ink, indent: 0, after: 4 },
      p: { font: regular, size: 11, color: rgb(0.1, 0.1, 0.12), indent: 0, after: 4 },
      li: { font: regular, size: 11, color: rgb(0.1, 0.1, 0.12), indent: 14, after: 3 },
      note: { font: regular, size: 10, color: rgb(0.4, 0.3, 0.1), indent: 0, after: 4 },
    }[block.t];
    const lines = wrap(style.font, text, style.size, width - margin * 2 - style.indent);
    const lineHeight = style.size * 1.45;
    ensure(lineHeight * Math.min(lines.length, 2) + (block.t === "h2" ? 6 : 0));
    if (block.t === "h2") y -= 6;
    lines.forEach((line, index) => {
      ensure(lineHeight);
      if (block.t === "li" && index === 0) page.drawCircle({ x: margin + 4, y: y - style.size * 0.35, size: 1.6, color: ink });
      page.drawText(line, { x: margin + style.indent, y: y - style.size, size: style.size, font: style.font, color: style.color });
      y -= lineHeight;
    });
    y -= style.after;
  }
  return doc.save();
}

const CRLF = "\r\n";
const BOM = "\uFEFF";

function csv(rows: readonly (readonly (string | number)[])[]): string {
  const cell = (value: string | number) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return BOM + rows.map((row) => row.map(cell).join(",")).join(CRLF) + CRLF;
}

function laporanKeuangan(): string {
  const header = ["Tanggal", "Keterangan", "Jenis", "Pemasukan (Rp)", "Pengeluaran (Rp)", "Saldo (Rp)"];
  const sample: [string, string, string, number, number][] = [
    ["2026-01-02", "Modal awal", "Modal", 2000000, 0], ["2026-01-03", "Beli bahan baku", "Belanja", 0, 450000], ["2026-01-04", "Penjualan harian", "Penjualan", 380000, 0],
    ["2026-01-05", "Beli kemasan", "Belanja", 0, 120000], ["2026-01-06", "Penjualan harian", "Penjualan", 520000, 0], ["2026-01-07", "Ongkos kirim", "Operasional", 0, 60000],
  ];
  const body = Array.from({ length: 40 }, (_, index) => {
    const row = index + 2;
    const base = sample[index] ?? ["", "", "", "", ""];
    return [base[0], base[1], base[2], base[3] === 0 ? "" : base[3], base[4] === 0 ? "" : base[4], `=IF(AND(D${row}="",E${row}=""),"",SUM($D$2:D${row})-SUM($E$2:E${row}))`];
  });
  const end = body.length + 1;
  return csv([
    header, ...body, [], ["", "RINGKASAN", "", "", "", ""],
    ["", "Total pemasukan", "", `=SUM(D2:D${end})`, "", ""], ["", "Total pengeluaran", "", "", `=SUM(E2:E${end})`, ""],
    ["", "Laba / saldo akhir", "", "", "", `=SUM(D2:D${end})-SUM(E2:E${end})`], [],
    ["", "Cara pakai: ganti baris contoh dengan transaksi usahamu. Isi Pemasukan atau Pengeluaran, kolom Saldo terhitung sendiri. Jenis: Penjualan, Belanja, Operasional, Gaji, Modal.", "", "", "", ""],
  ]);
}

function kalkulatorHpp(): string {
  const bahan: [string, number, string, number][] = [["Tepung terigu", 0.25, "kg", 12000], ["Gula pasir", 0.1, "kg", 16000], ["Telur", 2, "butir", 2500], ["Mentega", 0.1, "kg", 90000]];
  const rows: (string | number)[][] = [["KALKULATOR HARGA POKOK DAN HARGA JUAL"], ["Isi sel yang berisi contoh. Sel lain terhitung otomatis."], [],
    ["A. BAHAN BAKU PER SATU BATCH", "", "", "", ""], ["Bahan", "Jumlah dipakai", "Satuan", "Harga per satuan (Rp)", "Biaya (Rp)"]];
  bahan.forEach(([name, qty, unit, price], index) => rows.push([name, qty, unit, price, `=B${6 + index}*D${6 + index}`]));
  for (let index = bahan.length; index < 8; index += 1) rows.push(["", "", "", "", `=IF(B${6 + index}="","",B${6 + index}*D${6 + index})`]);
  rows.push(["Total bahan", "", "", "", "=SUM(E6:E13)"], []);
  rows.push(["B. BIAYA LAIN PER BATCH", "", "", "", ""], ["Tenaga kerja", "", "", "", 40000], ["Kemasan", "", "", "", 20000], ["Gas / listrik", "", "", "", 10000], ["Total biaya lain", "", "", "", "=SUM(E17:E19)"], []);
  rows.push(["C. HARGA POKOK", "", "", "", ""], ["Jumlah produk dihasilkan per batch", "", "", "", 20], ["Total biaya per batch", "", "", "", "=E14+E20"], ["Harga pokok per produk (HPP)", "", "", "", "=E24/E23"], []);
  rows.push(["D. HARGA JUAL", "", "", "", ""], ["Target laba dari harga jual (persen)", "", "", "", 40], ["Harga jual yang disarankan", "", "", "", "=E25/(1-E28/100)"],
    ["Harga jual dibulatkan ke atas (Rp500)", "", "", "", "=CEILING(E29,500)"], ["Laba per produk", "", "", "", "=E30-E25"], ["Laba per batch", "", "", "", "=E31*E23"]);
  return csv(rows);
}

function kalenderKonten(): string {
  const themes: [string, string, string, string][] = [
    ["Perkenalan", "Foto + teks", "Kenalkan dirimu dan alasan membuat usaha ini", "Ikuti akun untuk cerita lainnya"],
    ["Masalah pelanggan", "Carousel", "3 masalah yang sering dialami pelangganmu", "Simpan unggahan ini"],
    ["Produk unggulan", "Foto", "Satu produk terbaik dan keunggulannya", "Pesan lewat pesan langsung"],
    ["Di balik layar", "Video pendek", "Proses membuat atau mengemas pesanan", "Komentar produk apa yang ingin kamu lihat"],
    ["Tips", "Carousel", "Satu tips singkat yang berguna untuk pelangganmu", "Bagikan ke teman yang butuh"],
    ["Bukti pelanggan", "Tangkapan layar", "Ulasan atau foto dari pembeli", "Tulis ulasanmu juga"],
    ["Penawaran", "Foto + teks", "Promo terbatas minggu ini", "Pesan sebelum promo berakhir"],
  ];
  const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const rows: (string | number)[][] = [["Hari ke", "Hari", "Tema", "Format", "Ide judul atau isi", "Ajakan (CTA)", "Status"]];
  for (let day = 1; day <= 30; day += 1) {
    const [theme, format, idea, cta] = themes[(day - 1) % themes.length];
    rows.push([day, days[(day - 1) % 7], theme, format, `${idea} (variasi ${Math.ceil(day / 7)})`, cta, "Belum tayang"]);
  }
  rows.push([], ["", "", "Cara pakai: ganti ide dengan produkmu sendiri, tandai kolom Status menjadi Tayang setelah diunggah. Pola 7 tema berulang setiap minggu."]);
  return csv(rows);
}

export type BuiltFile = { filename: string; contentType: string; body: Uint8Array };

const encoder = new TextEncoder();
const MIME: Record<DigitalFormat, string> = { csv: "text/csv; charset=utf-8", pdf: "application/pdf" };

export async function buildDigitalFile(slug: string): Promise<BuiltFile | null> {
  const uploaded = row<{ slug: string; format: DigitalFormat; mime: string; bytes: Uint8Array }>(
    getDb().prepare("SELECT slug, format, mime, bytes FROM product_digital_files WHERE slug=?").get(slug),
  );
  if (uploaded) {
    return {
      filename: `${uploaded.slug}.${uploaded.format}`,
      contentType: uploaded.mime,
      body: new Uint8Array(uploaded.bytes),
    };
  }
  const meta = findDigitalFile(slug);
  if (!meta) return null;
  let body: Uint8Array;
  switch (slug) {
    case "template-laporan-keuangan": body = encoder.encode(laporanKeuangan()); break;
    case "kalkulator-hpp": body = encoder.encode(kalkulatorHpp()); break;
    case "kalender-konten-30-hari": body = encoder.encode(kalenderKonten()); break;
    case "panduan-mulai-usaha": body = await renderPdf("Panduan Mulai Usaha dari Nol", PANDUAN); break;
    case "paket-dokumen-usaha": body = await renderPdf("Paket Dokumen Usaha Siap Pakai", DOKUMEN); break;
    default: return null;
  }
  return { filename: `${slug}.${meta.format}`, contentType: MIME[meta.format], body };
}

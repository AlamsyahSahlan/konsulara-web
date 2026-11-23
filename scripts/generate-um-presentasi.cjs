// Presentasi tugas AI Connect (Universitas Muhammadiyah Makassar) dengan transisi Morph antar slide.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');

const root = path.resolve(__dirname, '..');
const assets = path.join(__dirname, 'assets', 'um');
const shots = path.join(assets, 'shots');
const outputPath = path.join(root, 'Presentasi-Rintis-AI-Unismuh-Alamsyah-Sahlan.pptx');
const W = 13.333, H = 7.5, FONT = 'Segoe UI';
const C = { navy: '17306F', blue: '26418A', gold: 'F9C80E', paper: 'F5F7FC', white: 'FFFFFF', ink: '1B2540', muted: '5B6785', line: 'D6DDEE', soft: 'DCE6FA', goldSoft: 'FFF3C4' };

const pptx = new pptxgen();
pptx.defineLayout({ name: 'UM_WIDE', width: W, height: H });
pptx.layout = 'UM_WIDE';
pptx.author = 'Alamsyah Sahlan';
pptx.company = 'Universitas Muhammadiyah Makassar';
pptx.title = 'Rintis AI - AI Agent Pendamping Strategi Bisnis UMKM';
pptx.lang = 'id-ID';
pptx.theme = { headFontFace: FONT, bodyFontFace: FONT, lang: 'id-ID' };

// Posisi tiga bentuk Morph pada tiap slide; nama "!!" membuat PowerPoint menganimasikannya antar slide.
const BLOBS = [
  [[8.6, -2.2, 7.2, C.gold, 0], [10.3, 3.8, 4.4, C.blue, 25], [-1.2, 5.2, 2.6, C.soft, 20]],
  [[10.8, -1.6, 4.6, C.gold, 55], [-1.8, 4.2, 4.2, C.soft, 10], [11.9, 5.4, 2.4, C.blue, 70]],
  [[11.2, 4.6, 3.8, C.gold, 55], [-1.4, -1.4, 3.2, C.soft, 10], [12.1, -0.6, 2.2, C.blue, 70]],
  [[-1.6, 5.4, 3.4, C.gold, 55], [11.4, -1.2, 3.4, C.soft, 10], [12.2, 5.6, 2.0, C.blue, 75]],
  [[5.2, -3.8, 5.2, C.gold, 62], [-1.6, 5.0, 3.0, C.soft, 10], [11.8, 5.2, 2.8, C.blue, 72]],
  [[11.6, -1.8, 3.6, C.gold, 58], [-2.0, 3.0, 3.4, C.soft, 12], [10.8, 5.9, 2.2, C.blue, 74]],
  [[-1.8, -2.0, 4.2, C.gold, 60], [11.2, 4.4, 4.4, C.soft, 10], [12.3, -0.4, 1.8, C.blue, 72]],
  [[11.0, 5.2, 3.8, C.gold, 58], [-1.8, 5.8, 2.8, C.soft, 12], [12.0, -1.0, 2.6, C.blue, 74]],
];
const shapes = [];
let slideCount = 0;
let blobTurn = 0;

function box(slide, x, y, w, h, options = {}) {
  shapes.push({ slide: slideCount, x, y, w, h });
  slide.addShape(options.shape || pptx.ShapeType.roundRect, {
    x, y, w, h, rectRadius: options.radius ?? 0.12,
    fill: { color: options.fill || C.white, transparency: options.transparency ?? 0 },
    line: options.line ? { color: options.line, width: options.lineWidth || 1 } : { color: options.fill || C.white, transparency: 100 },
    ...(options.name ? { objectName: options.name } : {}),
  });
}

function text(slide, value, x, y, w, h, options = {}) {
  shapes.push({ slide: slideCount, x, y, w, h });
  slide.addText(value, { x, y, w, h, fontFace: FONT, fontSize: 16, color: C.ink, margin: 0, valign: 'top', fit: 'shrink', ...options });
}

function newSlide({ kicker, title, dark = false, notes }) {
  const slide = pptx.addSlide();
  slideCount += 1;
  slide.background = { color: dark ? C.navy : C.paper };
  BLOBS[blobTurn % BLOBS.length].forEach(([x, y, d, color, transparency], index) => {
    slide.addShape(pptx.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color, transparency }, line: { color, transparency: 100 }, objectName: `!!Bentuk${index + 1}` });
  });
  blobTurn += 1;
  if (kicker) text(slide, kicker.toLocaleUpperCase('id'), 0.7, 0.42, 9, 0.3, { fontSize: 12, bold: true, color: dark ? C.gold : C.blue, charSpacing: 2, objectName: '!!Kicker' });
  if (title) text(slide, title, 0.7, 0.78, 10.8, 0.95, { fontSize: 32, bold: true, color: dark ? C.white : C.navy, objectName: '!!Judul' });
  if (notes) slide.addNotes(notes);
  // Logo kecil di pojok kanan atas, sama di semua slide agar tidak ikut bergerak.
  slide.addShape(pptx.ShapeType.ellipse, { x: 12.0, y: 0.32, w: 0.82, h: 0.82, fill: { color: C.white }, line: { color: C.line, width: 0.75 }, objectName: '!!LogoLatar' });
  slide.addImage({ path: path.join(assets, 'logo-kecil.png'), x: 12.06, y: 0.38, w: 0.7, h: 0.7, altText: 'Logo Universitas Muhammadiyah Makassar', objectName: '!!Logo' });
  text(slide, 'Alamsyah Sahlan  |  Universitas Muhammadiyah Makassar', 0.7, 7.06, 8, 0.25, { fontSize: 10, color: dark ? C.soft : C.muted, objectName: '!!Pengisi' });
  text(slide, String(slideCount).padStart(2, '0'), 11.9, 7.02, 0.9, 0.3, { fontSize: 12, bold: true, color: dark ? C.gold : C.blue, align: 'right', objectName: '!!Nomor' });
  return slide;
}

function image(slide, file, x, y, w, alt) {
  const { width, height } = readPng(path.join(shots, file));
  const h = w * height / width;
  shapes.push({ slide: slideCount, x, y, w, h });
  slide.addShape(pptx.ShapeType.roundRect, { x: x - 0.05, y: y - 0.05, w: w + 0.1, h: h + 0.1, rectRadius: 0.08, fill: { color: C.white }, line: { color: C.line, width: 1 } });
  slide.addImage({ path: path.join(shots, file), x, y, w, h, altText: alt });
  return h;
}

function readPng(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.readUInt32BE(0) !== 0x89504e47) throw new Error(`Bukan PNG: ${file}`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function bullets(slide, items, x, y, w, h, options = {}) {
  text(slide, items.map((item) => ({ text: item, options: { bullet: { indent: 16 }, breakLine: true, paraSpaceAfter: 6 } })), x, y, w, h, { fontSize: 15, ...options });
}

// Pita kesimpulan di bawah konten: satu kalimat inti yang bisa langsung dibaca pendengar.
function takeaway(slide, value, y = 6.3, h = 0.55) {
  box(slide, 0.7, y, 12.0, h, { fill: C.goldSoft, line: C.gold });
  text(slide, value, 0.95, y + 0.07, 11.5, h - 0.14, { fontSize: 13.5, bold: true, color: C.navy, valign: 'middle' });
}

// Daftar istilah: setiap baris berisi istilah tebal lalu penjelasannya dalam bahasa sederhana.
function glossary(slide, rows, x, y, w, rowHeight, options = {}) {
  rows.forEach(([term, meaning], index) => {
    text(slide, [
      { text: term, options: { bold: true, color: C.navy } },
      { text: `  ${meaning}`, options: { color: C.ink } },
    ], x, y + index * rowHeight, w, rowHeight - 0.08, { fontSize: options.fontSize || 12.5, ...options });
  });
}

// Kotak penjelasan putih dengan judul; konten diisi pemanggil.
function panel(slide, x, y, w, h, title, options = {}) {
  box(slide, x, y, w, h, { fill: options.fill || C.white, line: options.line || C.line });
  if (title) text(slide, title, x + 0.3, y + 0.18, w - 0.6, 0.4, { fontSize: 16, bold: true, color: options.titleColor || C.navy });
}

// 1. Sampul
{
  const slide = newSlide({ kicker: 'Tugas AI Connect  |  20 Oktober 2026', dark: true, notes: 'Assalamualaikum warahmatullahi wabarakatuh. Selamat pagi, bapak dan ibu. Nama saya Alamsyah Sahlan dari Universitas Muhammadiyah Makassar. Pada tugas AI Connect ini, saya membuat Rintis AI, yaitu AI Agent yang mendampingi calon pengusaha dan pelaku UMKM. Fungsinya membantu menilai ide usaha, menghitung modal dan untung, menyusun cara berpromosi, dan menyiapkan bahan promosi.' });
  text(slide, 'RINTIS AI', 0.7, 1.7, 8, 1.2, { fontSize: 66, bold: true, color: C.white, objectName: '!!Judul' });
  text(slide, 'AI Agent pendamping strategi bisnis\nuntuk calon pengusaha dan UMKM', 0.72, 3.05, 7.6, 1.3, { fontSize: 26, color: C.soft });
  text(slide, [{ text: 'Alamsyah Sahlan', options: { bold: true, color: C.white, fontSize: 20, breakLine: true } }, { text: 'Universitas Muhammadiyah Makassar', options: { color: C.gold, fontSize: 16 } }], 0.72, 5.3, 7, 0.9, {});
  slide.addImage({ path: path.join(assets, 'kampus.jpg'), x: 8.7, y: 1.55, w: 4.1, h: 4.6, sizing: { type: 'cover', w: 4.1, h: 4.6 }, altText: 'Kampus Universitas Muhammadiyah Makassar' });
  shapes.push({ slide: slideCount, x: 8.7, y: 1.55, w: 4.1, h: 4.6 });
  text(slide, 'Foto kampus: Wikimedia Commons (CC0)', 8.7, 6.25, 4.1, 0.25, { fontSize: 9, color: C.soft, align: 'right' });
}

// 2. Alur presentasi
{
  const slide = newSlide({ kicker: 'Gambaran isi', title: 'Alur presentasi', notes: 'Presentasi ini terdiri dari enam bagian. Pertama, masalah yang ingin diselesaikan. Kedua, rumusan tugas AI Agent dalam satu kalimat. Ketiga, contoh pengguna. Keempat, solusi dan cara kerja Rintis AI. Kelima, hasil nyata berupa tampilan aplikasi. Terakhir, batas aplikasi saat ini dan langkah berikutnya.' });
  const items = [['01', 'Menentukan problem', 'Empat pertanyaan kunci'], ['02', 'Kalimat tugas', 'Untuk siapa, masalah, fungsi, manfaat'], ['03', 'User persona', 'Satu persona sederhana'], ['04', 'Solusi dan cara kerja', 'Rintis AI sebagai AI Agent'], ['05', 'Hasil nyata', 'Angka usaha, poster, dan spanduk'], ['06', 'Batas dan langkah berikutnya', 'Jujur tentang kondisi saat ini']];
  items.forEach(([number, title, detail], index) => {
    const x = 0.7 + (index % 2) * 6.1, y = 2.0 + Math.floor(index / 2) * 1.55;
    box(slide, x, y, 5.8, 1.3, { fill: C.white, line: C.line });
    text(slide, number, x + 0.3, y + 0.25, 0.9, 0.8, { fontSize: 32, bold: true, color: C.gold });
    text(slide, title, x + 1.35, y + 0.25, 4.2, 0.45, { fontSize: 20, bold: true, color: C.navy });
    text(slide, detail, x + 1.35, y + 0.75, 4.2, 0.35, { fontSize: 14, color: C.muted });
  });
}

// 3. Menentukan problem
{
  const slide = newSlide({ kicker: 'Langkah 1', title: 'Menentukan problem', notes: 'Jawab empat pertanyaan pada tugas. Penekanan: masalah utamanya bukan kurang ide, tetapi kurang cara menilai ide dan menghitungnya sebelum modal dikeluarkan.' });
  const cards = [
    ['Apa masalah yang sering terjadi?', 'Calon pengusaha bingung memilih ide, tidak tahu cara menghitung modal, biaya, dan untung, serta tidak punya strategi promosi. Keputusan diambil dengan perasaan sehingga usaha rawan rugi.'],
    ['Bagaimana mereka menyelesaikannya sekarang?', 'Mencari di Google dan YouTube, bertanya ke teman atau keluarga, mencatat di buku atau Excel, dan membuat poster sendiri di Canva. Prosesnya terpisah-pisah dan memakan waktu.'],
    ['Siapa yang mengalami masalah tersebut?', 'Calon pengusaha pemula, termasuk mahasiswa, dan pemilik UMKM yang ingin berkembang tetapi tidak punya konsultan bisnis.'],
    ['Bagian mana yang bisa dibantu AI Agent?', 'Menyusun alternatif ide, anggaran awal, proyeksi untung dan titik impas, strategi pemasaran, jadwal kerja, serta poster dan laporan siap pakai.'],
  ];
  cards.forEach(([question, answer], index) => {
    const x = 0.7 + (index % 2) * 6.1, y = 1.85 + Math.floor(index / 2) * 2.55;
    box(slide, x, y, 5.8, 2.3, { fill: C.white, line: C.line });
    box(slide, x, y, 0.12, 2.3, { fill: index === 3 ? C.gold : C.blue, radius: 0.05 });
    text(slide, question, x + 0.4, y + 0.22, 5.2, 0.5, { fontSize: 16, bold: true, color: C.navy });
    text(slide, answer, x + 0.4, y + 0.85, 5.2, 1.4, { fontSize: 14, color: C.ink });
  });
}

// 4. Kalimat tugas
{
  const slide = newSlide({ kicker: 'Langkah 2', title: 'Rumusan AI Agent', dark: true, notes: 'Bacakan kalimat tugas dengan format yang diminta: Untuk [target pengguna] yang mengalami [masalah], kami akan membangun AI Agent yang dapat [fungsi utama] sehingga [manfaat yang diharapkan].' });
  const key = { bold: true, color: C.gold };
  text(slide, [
    { text: 'Untuk ', options: {} }, { text: 'calon pengusaha dan pemilik UMKM', options: key },
    { text: ' yang mengalami ', options: {} }, { text: 'kesulitan menilai ide, menghitung modal dan untung, serta menyusun strategi pemasaran', options: key },
    { text: ', kami akan membangun AI Agent yang dapat ', options: {} }, { text: 'menyusun rencana usaha lengkap, strategi pemasaran, dan materi promosi secara otomatis', options: key },
    { text: ' sehingga ', options: {} }, { text: 'keputusan awal usaha lebih terarah, terukur, dan siap dieksekusi', options: key }, { text: '.', options: {} },
  ], 0.7, 2.0, 11.2, 4.4, { fontSize: 27, color: C.white, lineSpacingMultiple: 1.25 });
  ['Target pengguna', 'Masalah', 'Fungsi utama', 'Manfaat'].forEach((label, index) => {
    box(slide, 0.7 + index * 2.85, 6.35, 2.65, 0.42, { fill: C.blue, radius: 0.2 });
    text(slide, label, 0.7 + index * 2.85, 6.4, 2.65, 0.32, { fontSize: 13, bold: true, color: C.gold, align: 'center' });
  });
}

// 5. Persona
{
  const slide = newSlide({ kicker: 'Langkah 3', title: 'User persona sederhana', notes: 'Persona ini fiktif dan dibuat sebagai contoh. Jelaskan setiap kotak sesuai template tugas: nama, profil, pain point, goal, current tools, expected outcome.' });
  box(slide, 0.7, 1.85, 12.0, 0.95, { fill: C.navy });
  slide.addShape(pptx.ShapeType.ellipse, { x: 0.95, y: 1.97, w: 0.72, h: 0.72, fill: { color: C.gold }, line: { color: C.gold, transparency: 100 } });
  text(slide, 'RA', 0.95, 2.1, 0.72, 0.45, { fontSize: 20, bold: true, color: C.navy, align: 'center' });
  text(slide, [{ text: 'Rafli Ananda (nama fiktif)', options: { bold: true, fontSize: 20, color: C.white, breakLine: true } }, { text: 'Persona: calon pengusaha mahasiswa di Makassar', options: { fontSize: 13, color: C.soft } }], 1.9, 1.98, 9, 0.75, {});
  const cells = [
    ['Nama persona', 'Rafli Ananda: pemula yang rajin tetapi belum punya pengalaman usaha dan belum punya konsultan bisnis.'],
    ['Profil', 'Mahasiswa semester 7, 22 tahun, tinggal di Makassar. Punya modal Rp4 juta dari tabungan dan ingin membuka usaha es kopi di sekitar kampus.'],
    ['Pain point', 'Bingung memilih ide, tidak tahu cara menghitung modal dan untung, tidak punya strategi promosi, dan penjualan tidak tercatat rapi.'],
    ['Goal', 'Usaha berjalan dalam 3 bulan dengan untung yang stabil dan keputusan yang berdasarkan angka.'],
    ['Current tools', 'Google dan YouTube, WhatsApp, catatan di buku atau Excel, dan Canva untuk membuat poster.'],
    ['Expected outcome', 'Rencana usaha lengkap beserta anggaran, strategi pemasaran, poster, dan kalender pencatatan dalam hitungan menit.'],
  ];
  cells.forEach(([label, body], index) => {
    const x = 0.7 + (index % 3) * 4.05, y = 3.0 + Math.floor(index / 3) * 1.9;
    box(slide, x, y, 3.9, 1.75, { fill: C.white, line: C.line });
    text(slide, label, x + 0.25, y + 0.15, 3.4, 0.35, { fontSize: 14, bold: true, color: C.blue });
    text(slide, body, x + 0.25, y + 0.55, 3.4, 1.1, { fontSize: 12.5, color: C.ink });
  });
}

// 6. Solusi
{
  const slide = newSlide({ kicker: 'Solusi', title: 'Rintis AI: konsultan bisnis dalam satu web', notes: 'Tadi kita sudah melihat masalahnya. Calon pengusaha seperti Rafli bingung memilih ide, tidak tahu cara menghitung modal dan untung, dan tidak punya cara berpromosi. Pertanyaannya, bagaimana kita membantu orang seperti Rafli? Di sinilah Rintis AI berperan. Solusi yang saya buat bernama Rintis AI. Gampangnya, ini seperti konsultan bisnis yang ada di dalam satu website. Pengguna tidak perlu lagi mencari informasi di banyak tempat, karena semuanya sudah dikerjakan di satu tempat. Ada empat bagian. Bagian pertama adalah analisis ide. Pengguna cukup menuliskan berapa modalnya, di mana lokasinya, siapa calon pembelinya, dan apa kemampuannya. Dari data itu, aplikasi menyarankan beberapa ide usaha yang cocok, lengkap dengan alasan dan risikonya. Contohnya, dengan modal empat juta rupiah di sekitar kampus, aplikasi menyarankan usaha es kopi. Setelah ide dipilih, masuk ke bagian kedua, yaitu rencana lengkap. Di sini ide itu diubah menjadi angka: berapa uang yang harus dikeluarkan di awal, berapa untung setiap bulan, dan kapan usaha tidak lagi rugi. Misalnya, untung dari satu produk empat ribu rupiah, dan usaha mulai aman ketika terjual lima puluh produk per bulan. Dengan begitu, keputusan tidak lagi memakai perasaan, tetapi berdasarkan hitungan. Bagian ketiga adalah strategi pemasaran. Usaha yang bagus pun tidak akan jalan kalau pembeli tidak tahu. Jadi aplikasi menyusun cara agar pembeli tahu dan datang, termasuk membagi uang promosi. Contohnya, uang promosi seratus ribu rupiah per bulan dibagi ke Instagram, poster, dan rekomendasi dari teman. Bagian keempat adalah eksekusi dan pantau. Semua rencana tadi diubah menjadi bahan yang siap dipakai, seperti poster yang bisa langsung dicetak. Setelah usaha berjalan, pengguna bisa mencatat penjualan hariannya, sehingga ia tahu hari itu untung atau rugi. Jadi kesimpulannya, Rintis AI menemani pengguna dari yang awalnya bingung memilih ide, sampai usahanya berjalan dan bisa dipantau.' });
  const items = [
    ['Analisis ide', 'Aplikasi menyarankan beberapa ide usaha yang cocok dengan modal, lokasi, calon pembeli, dan kemampuan pengguna.', 'Contoh: modal Rp4 juta di sekitar kampus, ide es kopi, lengkap dengan alasan dan risikonya.'],
    ['Rencana lengkap', 'Ide dihitung dengan angka: berapa uang yang keluar di awal, berapa untung tiap bulan, dan kapan usaha tidak lagi rugi.', 'Contoh: untung Rp4.000 per produk, usaha impas di 50 produk per bulan.'],
    ['Strategi pemasaran', 'Cara agar pembeli tahu dan datang: pesan utama, tempat berpromosi beserta uangnya, dan kegiatan 4 minggu.', 'Contoh: Rp100.000 per bulan dibagi ke Instagram, poster, dan rekomendasi teman.'],
    ['Eksekusi dan pantau', 'Hasil rencana menjadi bahan siap pakai. Setelah usaha jalan, pengguna mencatat penjualan harian dan melihat hasilnya.', 'Contoh: poster siap cetak dan kalender yang menunjukkan hari ini untung atau rugi.'],
  ];
  items.forEach(([title, body, example], index) => {
    const x = 0.7 + index * 3.05;
    box(slide, x, 1.85, 2.85, 4.25, { fill: C.white, line: C.line });
    slide.addShape(pptx.ShapeType.ellipse, { x: x + 0.3, y: 2.05, w: 0.6, h: 0.6, fill: { color: index === 3 ? C.gold : C.blue }, line: { color: C.white, transparency: 100 } });
    text(slide, String(index + 1), x + 0.3, 2.15, 0.6, 0.4, { fontSize: 18, bold: true, color: index === 3 ? C.navy : C.white, align: 'center' });
    text(slide, title, x + 0.25, 2.8, 2.5, 0.6, { fontSize: 16, bold: true, color: C.navy, fit: 'none' });
    text(slide, body, x + 0.3, 3.5, 2.3, 1.3, { fontSize: 13, color: C.ink });
    box(slide, x + 0.2, 4.85, 2.45, 1.1, { fill: C.goldSoft, radius: 0.08 });
    text(slide, example, x + 0.32, 4.92, 2.25, 0.98, { fontSize: 11.5, color: C.navy });
  });
  takeaway(slide, 'Intinya: satu web yang mengantar pengguna dari bingung memilih ide sampai usahanya berjalan dan terpantau.', 6.3, 0.5);
}

// 7. Cara kerja
{
  const slide = newSlide({ kicker: 'Cara kerja AI Agent', title: 'Dari data pengguna sampai siap dijalankan', notes: 'Setelah tahu apa itu Rintis AI, sekarang kita lihat cara kerjanya. Ada enam langkah, dari kiri ke kanan. Langkah pertama, isi profil. Pengguna mengisi modal, lokasi, calon pembeli, dan kemampuan yang dimiliki. Ini bahan dasar untuk semua hitungan. Setelah profil terisi, kita masuk ke langkah kedua, analisis. Aplikasi mengusulkan beberapa ide usaha beserta alasan cocok dan risikonya, lalu pengguna memilih satu. Setelah ide dipilih, masuk ke langkah ketiga, rencana. Ide itu dihitung menjadi anggaran awal, laba per bulan, titik impas, dan jadwal kerja. Rencana sudah ada, selanjutnya langkah keempat, pemasaran. Disusun cara menjual: tempat berpromosi, pembagian uang promosinya, dan kegiatan selama empat minggu. Setelah strategi siap, kita ke langkah kelima, materi. Semua rencana diubah menjadi bahan siap pakai: laporan PDF, presentasi, poster, dan spanduk. Terakhir, langkah keenam, pantau. Setelah usaha berjalan, pengguna mencatat penjualan harian, dan aplikasi menampilkan grafik dan saran. Jadi hasil tiap langkah menjadi bahan langkah berikutnya, pengguna tidak perlu mulai dari nol. Satu hal penting: angka laba dan titik impas dihitung dengan rumus tetap di aplikasi, bukan ditulis oleh AI, supaya konsisten dan bisa diperiksa. Aplikasi punya dua mode. Mode MOCK adalah contoh simulasi untuk demo. Mode Copilot memakai AI sungguhan. Gambar pada slide berikutnya berasal dari mode MOCK.' });
  const steps = [
    ['Isi profil', 'Pengguna mengisi modal, lokasi, calon pembeli, dan kemampuan yang dimiliki. Ini bahan dasar semua hitungan.'],
    ['Analisis', 'Aplikasi mengusulkan beberapa ide usaha beserta alasan cocok dan risikonya. Pengguna memilih satu.'],
    ['Rencana', 'Ide yang dipilih dihitung: anggaran awal, laba per bulan, titik impas, dan jadwal kerja.'],
    ['Pemasaran', 'Disusun cara menjual: tempat berpromosi, pembagian uang promosinya, dan kegiatan 4 minggu.'],
    ['Materi', 'Rencana diubah menjadi bahan siap pakai: laporan PDF, PPT, poster, dan spanduk.'],
    ['Pantau', 'Setelah usaha jalan, pengguna mencatat penjualan harian. Aplikasi menampilkan grafik dan saran.'],
  ];
  steps.forEach(([title, body], index) => {
    const x = 0.7 + index * 2.02;
    slide.addShape(pptx.ShapeType.chevron, { x, y: 1.95, w: 1.95, h: 1.0, fill: { color: index % 2 ? C.blue : C.navy }, line: { color: C.white, transparency: 100 } });
    shapes.push({ slide: slideCount, x, y: 1.95, w: 1.95, h: 1.0 });
    text(slide, title, x + 0.4, 2.2, 1.2, 0.5, { fontSize: 15, bold: true, color: C.white, align: 'center', valign: 'middle' });
    text(slide, String(index + 1), x + 0.05, 3.1, 0.35, 0.3, { fontSize: 14, bold: true, color: C.gold });
    text(slide, body, x + 0.05, 3.45, 1.85, 2.6, { fontSize: 12.5, color: C.ink });
  });
  takeaway(slide, 'Laba dan titik impas dihitung dengan rumus tetap di aplikasi, bukan ditulis AI. Mode MOCK = contoh simulasi untuk demo; mode Copilot = AI sungguhan.', 6.2, 0.75);
}

// 8. Ringkasan angka rencana
{
  const slide = newSlide({ kicker: 'Hasil nyata 1', title: 'Rencana usaha: angka yang perlu diketahui', notes: 'Ini tampilan asli web Rintis AI. Contohnya pengguna yang punya modal empat juta rupiah. Dari modal itu, aplikasi langsung menghitung beberapa angka penting. Laba bulanan, artinya uang yang tersisa tiap bulan setelah semua biaya dibayar, di contoh ini tiga ratus dua puluh ribu rupiah. Titik impas adalah batas minimal penjualan supaya usaha tidak rugi, di sini lima puluh produk per bulan. Balik modal, artinya berapa bulan sampai uang awal kembali, sekitar tiga bulan. Perlu saya tegaskan, gambar ini dari mode simulasi, jadi angkanya contoh. Semua angka adalah perkiraan, bukan jaminan untung.' });
  const h = image(slide, 'analisis-metrik.png', 0.7, 1.85, 5.9, 'Ringkasan angka rencana usaha');
  text(slide, 'Contoh dengan modal Rp4.000.000. Gambar dari mode MOCK, jadi angkanya contoh simulasi.', 0.7, 1.85 + h + 0.2, 5.9, 0.6, { fontSize: 12, color: C.muted });
  panel(slide, 6.9, 1.85, 5.8, 4.3, 'Arti tiap angka');
  glossary(slide, [
    ['Modal Anda:', 'uang yang disiapkan pengguna, Rp4.000.000.'],
    ['Laba bulanan:', 'uang yang tersisa tiap bulan setelah semua biaya dibayar, Rp320.000.'],
    ['Margin laba:', 'dari tiap Rp100 yang masuk, berapa rupiah menjadi laba, di sini 24,6%.'],
    ['Laba per produk:', 'harga jual dikurangi biaya bahan, Rp10.000 − Rp6.000 = Rp4.000.'],
    ['Titik impas:', 'penjualan minimal per bulan agar tidak rugi, 50 produk.'],
    ['Balik modal:', 'berapa bulan sampai uang awal kembali, sekitar 3 bulan.'],
  ], 7.15, 2.7, 5.3, 0.58, { fontSize: 12.5 });
  takeaway(slide, 'Semua angka adalah perkiraan dari asumsi yang tertulis, bukan hasil riset pasar dan bukan jaminan untung.', 6.35, 0.5);
}

// 9. Poster dan spanduk
{
  const slide = newSlide({ kicker: 'Hasil nyata 2', title: 'Poster dan spanduk siap pakai', notes: 'Selain angka, Rintis AI juga menyiapkan bahan promosi. Di sebelah kiri ada dua contoh poster untuk media sosial atau ditempel di sekitar usaha, dan di sebelah kanan contoh spanduk berukuran tiga kali satu meter untuk dipasang di depan usaha. Pengguna bisa memilih gaya dan warna, bahkan memasukkan foto produknya sendiri. Foto yang tampil di sini hanya contoh. Hasilnya bisa diunduh dan langsung dicetak, jadi pengguna tidak perlu mendesain di aplikasi lain.' });
  const poster = image(slide, 'poster1.png', 0.7, 1.8, 3.1, 'Poster gaya studio modern');
  image(slide, 'poster2.png', 4.0, 1.8, 3.1, 'Poster gaya judul tegas dengan lencana');
  text(slide, 'Poster untuk media sosial atau ditempel di sekitar lokasi (kiri dan tengah). Spanduk 3 × 1 meter untuk dipasang di depan usaha (kanan).', 0.7, 1.8 + poster + 0.15, 6.4, 0.6, { fontSize: 12, color: C.muted });
  const banner = image(slide, 'spanduk.png', 7.5, 1.8, 5.2, 'Spanduk 3 x 1 meter');
  panel(slide, 7.5, 1.8 + banner + 0.35, 5.2, 6.35 - (1.8 + banner + 0.35), 'Yang bisa dilakukan pengguna');
  bullets(slide, ['Pilih gaya dari tiga template dan warna dari lima pilihan.', 'Unggah foto produk sendiri, lalu atur ukuran dan posisinya.', 'Unduh sebagai PNG atau PDF, siap cetak.'], 7.8, 1.8 + banner + 0.85, 4.7, 2.3, { fontSize: 12.5 });
}

// 10. Batas dan langkah berikutnya
{
  const slide = newSlide({ kicker: 'Jujur tentang kondisi saat ini', title: 'Batas dan langkah berikutnya', notes: 'Supaya adil, saya sampaikan juga batasnya. Rintis AI saat ini masih prototipe yang berjalan di satu komputer, belum ada akun pengguna dan belum ada server. Hasil di mode simulasi hanya contoh, bukan rekomendasi nyata. Angka harga, biaya, dan penjualan adalah asumsi yang harus dicek pengguna. Dan aplikasi ini belum diuji dengan pengguna sungguhan. Langkah berikutnya, saya ingin mengujinya dengan lima sampai sepuluh calon pengusaha atau pemilik UMKM, memastikan kualitas hasil dari mode AI sungguhan, lalu menambah akun pengguna dan penyimpanan di server.' });
  box(slide, 0.7, 1.9, 5.9, 4.6, { fill: C.white, line: C.line });
  text(slide, 'Batas saat ini', 1.0, 2.1, 5.3, 0.45, { fontSize: 18, bold: true, color: C.navy });
  bullets(slide, ['Masih prototipe di satu komputer, belum ada akun dan server.', 'Mode simulasi hanya contoh, bukan rekomendasi nyata.', 'Angka harga, biaya, dan penjualan adalah asumsi yang harus dicek.', 'Belum diuji dengan pengguna nyata.'], 1.0, 2.7, 5.3, 3.7, { fontSize: 15 });
  box(slide, 6.8, 1.9, 5.9, 4.6, { fill: C.navy });
  text(slide, 'Langkah berikutnya', 7.1, 2.1, 5.3, 0.45, { fontSize: 18, bold: true, color: C.gold });
  bullets(slide, ['Uji dengan 5 sampai 10 calon pengusaha atau UMKM.', 'Pastikan kualitas hasil dari mode AI sungguhan.', 'Tambah akun pengguna dan penyimpanan di server.', 'Tambah template untuk tiap jenis usaha.'], 7.1, 2.7, 5.3, 3.7, { fontSize: 15, color: C.white });
}

// 11. Penutup
{
  const slide = newSlide({ kicker: 'Terima kasih', dark: true, notes: 'Demikian presentasi saya tentang Rintis AI. Terima kasih atas perhatian bapak dan ibu. Saya siap menerima pertanyaan. Wassalamualaikum warahmatullahi wabarakatuh.' });
  text(slide, 'Terima kasih', 0.7, 2.0, 10, 1.3, { fontSize: 60, bold: true, color: C.white, objectName: '!!Judul' });
  text(slide, 'Temukan peluang. Rintis dengan arah.', 0.72, 3.5, 9, 0.7, { fontSize: 26, color: C.gold });
  text(slide, [{ text: 'Alamsyah Sahlan', options: { bold: true, fontSize: 20, color: C.white, breakLine: true } }, { text: 'Universitas Muhammadiyah Makassar', options: { fontSize: 16, color: C.soft } }], 0.72, 4.9, 7, 0.9, {});
}

function validate() {
  assert.equal(slideCount, 11, 'Presentasi harus 11 slide.');
  for (const item of shapes) {
    assert.ok([item.x, item.y, item.w, item.h].every(Number.isFinite), `Koordinat tidak valid di slide ${item.slide}`);
  }
  // Objek konten (bukan bentuk dekoratif) harus berada di dalam slide.
  for (const item of shapes.filter((entry) => entry.w < 12.5)) {
    if (item.x >= 0 && item.y >= 0 && item.w < 9) assert.ok(item.x + item.w <= W + 0.01 && item.y + item.h <= H + 0.01, `Objek di luar slide ${item.slide}: ${JSON.stringify(item)}`);
  }
}

// Menambahkan transisi Morph (PowerPoint 2019/365); aplikasi lain memakai Fade.
async function addMorph(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const transition = '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159"><p:transition spd="slow"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>';
  let patched = 0;
  for (const name of Object.keys(zip.files).filter((entry) => /^ppt\/slides\/slide\d+\.xml$/.test(entry))) {
    const number = Number(name.match(/slide(\d+)\.xml/)[1]);
    if (number < 2) continue;
    const xml = await zip.file(name).async('string');
    assert.ok(xml.includes('</p:clrMapOvr>') && xml.endsWith('</p:sld>'), `Struktur slide tidak dikenal: ${name}`);
    zip.file(name, xml.replace(/<\/p:sld>$/, `${transition}</p:sld>`));
    patched += 1;
  }
  assert.equal(patched, slideCount - 1);
  fs.writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

(async () => {
  validate();
  await pptx.writeFile({ fileName: outputPath });
  await addMorph(outputPath);
  console.log(`Presentasi dibuat: ${outputPath} (${slideCount} slide, transisi Morph)`);
})();


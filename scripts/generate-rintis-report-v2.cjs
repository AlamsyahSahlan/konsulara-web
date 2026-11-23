const fs = require('node:fs');
const path = require('node:path');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');

const pptx = new pptxgen();
pptx.defineLayout({ name: 'RINTIS_WIDE', width: 13.333, height: 7.5 });
pptx.layout = 'RINTIS_WIDE';
pptx.author = 'Alamsyah Sahlan';
pptx.company = 'Rintis AI';
pptx.subject = 'Laporan perkembangan, alasan ide, pengguna, dan rencana validasi Rintis AI';
pptx.title = 'Rintis AI | Laporan Perkembangan Produk';
pptx.lang = 'id-ID';
pptx.theme = { headFontFace: 'Georgia', bodyFontFace: 'Aptos', lang: 'id-ID' };

const C = {
  forest: '123D36',
  forest2: '1D5C4F',
  mint: 'DCE8DF',
  paper: 'FBF9F3',
  cream: 'F0EBDD',
  gold: 'E0B45C',
  coral: 'E8785C',
  blue: '4E7F86',
  ink: '1B302C',
  muted: '65746D',
  line: 'D9DED6',
  pale: 'EEF1EA',
  white: 'FFFFFF',
  rose: 'F7E6DF',
  yellow: 'F4EBD5',
};
const HEAD = 'Georgia';
const BODY = 'Aptos';
const S = pptx.ShapeType;
const logoPath = path.resolve('public/brand-mark.png');

function text(slide, value, x, y, w, h, opts = {}) {
  slide.addText(value, {
    x, y, w, h,
    fontFace: opts.fontFace || BODY,
    fontSize: opts.fontSize || 16,
    color: opts.color || C.ink,
    bold: opts.bold || false,
    margin: 0,
    breakLine: false,
    valign: opts.valign || 'mid',
    align: opts.align || 'left',
    paraSpaceAfterPt: 0,
    charSpacing: 0,
    isTextBox: true,
    ...opts,
  });
}

function rect(slide, x, y, w, h, fill, opts = {}) {
  slide.addShape(opts.radius ? S.roundRect : S.rect, {
    x, y, w, h,
    rectRadius: 0.06,
    line: { color: opts.line || fill, transparency: opts.lineTransparency ?? 100, width: opts.lineWidth || 0.8 },
    fill: { color: fill, transparency: opts.transparency || 0 },
  });
}

function rule(slide, x1, y1, x2, y2, color = C.line, width = 1) {
  slide.addShape(S.line, { x: x1, y: y1, w: x2 - x1, h: y2 - y1, line: { color, width } });
}

function circle(slide, x, y, d, fill, opts = {}) {
  slide.addShape(S.ellipse, {
    x, y, w: d, h: d,
    line: { color: opts.line || fill, transparency: opts.lineTransparency ?? 100, width: opts.lineWidth || 0.8 },
    fill: { color: fill, transparency: opts.transparency || 0 },
  });
}

function pictureLogo(slide, x, y, w, h) {
  slide.addImage({ path: logoPath, x, y, w, h, transparency: 0 });
}

function footer(slide, page, chapter, dark = false) {
  const color = dark ? 'B8CCC0' : C.muted;
  rule(slide, 0.7, 7.02, 12.63, 7.02, dark ? '49685D' : C.line, 0.7);
  text(slide, 'RINTIS AI   /   ' + chapter.toUpperCase(), 0.72, 7.12, 7.7, 0.16, {
    fontSize: 8, bold: true, color, charSpacing: 0.4,
  });
  text(slide, String(page).padStart(2, '0'), 12.02, 7.09, 0.55, 0.19, {
    fontSize: 9, bold: true, color: dark ? C.gold : C.forest, align: 'right',
  });
}

function page(chapter, pageNum, dark = false) {
  const slide = pptx.addSlide();
  slide.background = { color: dark ? C.forest : C.paper };
  footer(slide, pageNum, chapter, dark);
  return slide;
}

function title(slide, eyebrow, headline, subline, opts = {}) {
  const primary = opts.dark ? C.white : C.forest;
  const secondary = opts.dark ? 'D3E0D8' : C.muted;
  text(slide, eyebrow.toUpperCase(), 0.74, 0.42, 10.8, 0.22, {
    fontSize: 9, bold: true, color: opts.accent || C.coral, charSpacing: 1,
  });
    text(slide, headline, 0.72, 0.78, 11.85, opts.titleH || 0.76, {
    fontFace: HEAD, fontSize: opts.titleSize || 27, bold: true, color: primary, valign: 'top',
  });
  if (subline) text(slide, subline, 0.75, opts.subY || 1.65, 11.6, 0.48, {
    fontSize: 12, color: secondary, valign: 'top',
  });
}

function tag(slide, value, x, y, w, fill, color = C.white) {
  rect(slide, x, y, w, 0.28, fill);
  text(slide, value.toUpperCase(), x + 0.1, y + 0.03, w - 0.2, 0.18, {
    fontSize: 8, bold: true, color, charSpacing: 0.5,
  });
}

function bullet(slide, value, x, y, w, opts = {}) {
  circle(slide, x, y + 0.1, 0.075, opts.dot || C.coral);
  text(slide, value, x + 0.2, y, w - 0.2, opts.h || 0.55, {
    fontSize: opts.fontSize || 12,
    color: opts.color || C.ink,
    valign: 'top',
  });
}

function markTransition(slide, dir) {
  slide._rintisTransition = dir;
}

// 01 — Cover: brand and author are the first viewport signal.
{
  const slide = pptx.addSlide();
  slide.background = { color: C.forest };
  rect(slide, 8.44, 0, 4.9, 7.02, C.cream);
  rect(slide, 8.36, 0, 0.08, 7.02, C.coral);
  pictureLogo(slide, 0.82, 0.72, 0.68, 0.68);
  text(slide, 'RINTIS AI', 1.68, 0.83, 3.8, 0.32, { fontSize: 15, bold: true, color: C.white, charSpacing: 1.3 });
  text(slide, 'Temukan peluang.\nRintis dengan arah.', 0.82, 1.82, 7.25, 1.55, {
    fontFace: HEAD, fontSize: 37, bold: true, color: C.white, valign: 'top',
  });
  rule(slide, 0.85, 3.73, 2.18, 3.73, C.gold, 3.5);
  text(slide, 'Laporan perkembangan produk', 0.86, 4.02, 6.8, 0.42, { fontSize: 19, color: 'E0E8E0' });
  text(slide, 'Disusun oleh', 0.86, 5.42, 2.0, 0.24, { fontSize: 10, color: 'B8CCC0' });
  text(slide, 'ALAMSYAH SAHLAN', 0.86, 5.77, 4.6, 0.34, { fontSize: 14, bold: true, color: C.white, charSpacing: 1.1 });
  text(slide, '20 Oktober 2026', 0.86, 6.24, 3.2, 0.24, { fontSize: 11, color: 'D2DDD4' });

  text(slide, 'GAMBARAN PRODUK', 9.0, 0.76, 3.2, 0.24, { fontSize: 9, bold: true, color: C.forest2, charSpacing: 1.1 });
  text(slide, 'Pendamping awal\nuntuk keputusan\nusaha yang lebih\nterarah.', 9.0, 1.28, 3.55, 1.76, {
    fontFace: HEAD, fontSize: 25, bold: true, color: C.forest, valign: 'top',
  });
  rule(slide, 9.0, 3.38, 12.45, 3.38, C.gold, 1.2);
  const coverSteps = [
    ['01', 'Pahami kondisi'], ['02', 'Bandingkan ide'], ['03', 'Uji asumsi'],
  ];
  coverSteps.forEach((item, i) => {
    const y = 3.83 + i * 0.7;
    circle(slide, 9.04, y, 0.3, i === 2 ? C.coral : C.forest);
    text(slide, item[0], 9.04, y + 0.08, 0.3, 0.12, { fontSize: 7, bold: true, color: C.white, align: 'center' });
    text(slide, item[1], 9.52, y + 0.02, 2.8, 0.25, { fontSize: 13, bold: true, color: C.ink });
  });
  text(slide, 'Prototipe lokal  /  status fitur diperiksa 20 Okt 2026', 9.0, 6.2, 3.55, 0.45, { fontSize: 9, color: C.muted, valign: 'top' });
  markTransition(slide, 'l');
}

// 02 — Product definition
{
  const slide = page('Gambaran produk', 2);
  title(slide, '01 / Gambaran produk', 'Satu tempat untuk memikirkan usaha sebelum melangkah', 'Rintis AI membantu calon pengusaha dan UMKM menghubungkan ide dengan modal, pelanggan, kemampuan, biaya, serta risiko.');
  rect(slide, 0.78, 2.42, 4.25, 3.62, C.forest);
  text(slide, 'MASALAH YANG DIBANTU', 1.08, 2.76, 3.25, 0.22, { fontSize: 9, bold: true, color: C.gold, charSpacing: 0.9 });
  text(slide, '“Ide usaha mana\nyang masuk akal\nuntuk kondisi saya?”', 1.08, 3.23, 3.45, 1.5, { fontFace: HEAD, fontSize: 26, bold: true, color: C.white, valign: 'top' });
  text(slide, 'Bukan memilihkan hidup pengguna. Membantu memperjelas pilihan dan hal yang perlu diuji.', 1.1, 5.14, 3.42, 0.58, { fontSize: 12, color: 'D5E1D8', valign: 'top' });

  const outcomes = [
    { y: 2.55, n: '01', t: 'Jelajahi', d: 'Cari atau kembangkan ide dengan konteks pengguna.' },
    { y: 3.62, n: '02', t: 'Pertimbangkan', d: 'Lihat asumsi, risiko, dan langkah validasi.' },
    { y: 4.69, n: '03', t: 'Rencanakan', d: 'Pilih tindakan kecil; simpan hasil untuk ditinjau.' },
  ];
  outcomes.forEach((o, i) => {
    circle(slide, 5.68, o.y, 0.42, i === 2 ? C.coral : C.gold);
    text(slide, o.n, 5.68, o.y + 0.12, 0.42, 0.16, { fontSize: 9, bold: true, color: C.forest, align: 'center' });
    text(slide, o.t, 6.38, o.y - 0.01, 2.0, 0.3, { fontFace: HEAD, fontSize: 18, bold: true, color: C.ink });
    text(slide, o.d, 8.6, o.y - 0.01, 3.45, 0.48, { fontSize: 12, color: C.muted, valign: 'top' });
    if (i < 2) rule(slide, 6.38, o.y + 0.7, 12.1, o.y + 0.7);
  });
  tag(slide, 'Bukan jaminan keuntungan', 5.68, 5.7, 2.5, C.rose, C.forest);
  markTransition(slide, 'r');
}

// 03 — Why the idea
{
  const slide = page('Alasan ide', 3);
  title(slide, '02 / Alasan memilih ide', 'Keputusan usaha sering dimulai sebelum semua jawaban tersedia', 'Ide ini dipilih untuk membantu orang menyusun pertanyaan dan menimbang pilihan, bukan menjual kepastian.');
  const cols = [
    { x: 0.82, no: '01', title: 'Modal terbatas', problem: 'Pilihan usaha harus cocok dengan dana dan sumber daya yang benar-benar ada.', response: 'Pertimbangkan modal dan kemampuan sejak awal.', color: C.forest, fill: C.pale },
    { x: 4.92, no: '02', title: 'Informasi belum lengkap', problem: 'Harga, pelanggan, lokasi, dan pesaing mungkin belum tervalidasi.', response: 'Tampilkan asumsi dan hal yang masih perlu dicek.', color: C.coral, fill: C.rose },
    { x: 9.02, no: '03', title: 'Langkah terasa rumit', problem: 'Menyambungkan ide, biaya, rencana, dan pengujian bisa membingungkan.', response: 'Pecah keputusan menjadi langkah kecil yang dapat ditinjau.', color: C.blue, fill: 'E3ECEE' },
  ];
  cols.forEach((c) => {
    rect(slide, c.x, 2.5, 3.48, 3.64, c.fill);
    text(slide, c.no, c.x + 0.25, 2.78, 0.58, 0.34, { fontFace: HEAD, fontSize: 20, bold: true, color: c.color });
    text(slide, c.title, c.x + 0.25, 3.32, 2.95, 0.45, { fontFace: HEAD, fontSize: 18, bold: true, color: C.ink });
    text(slide, 'TANTANGAN', c.x + 0.25, 4.0, 2.5, 0.2, { fontSize: 8, bold: true, color: c.color, charSpacing: 0.7 });
    text(slide, c.problem, c.x + 0.25, 4.28, 2.94, 0.64, { fontSize: 11, color: C.muted, valign: 'top' });
    rule(slide, c.x + 0.25, 5.02, c.x + 3.18, 5.02, c.color, 1.3);
    text(slide, 'RESPONS RINTIS AI', c.x + 0.25, 5.22, 2.55, 0.2, { fontSize: 8, bold: true, color: c.color, charSpacing: 0.55 });
    text(slide, c.response, c.x + 0.25, 5.48, 2.92, 0.52, { fontSize: 11, bold: true, color: C.ink, valign: 'top' });
  });
  text(slide, 'Dasar produk diambil dari tujuan yang tercatat pada spesifikasi. Ini bukan kesimpulan survei pasar atau wawancara pengguna.', 0.86, 6.42, 11.5, 0.28, { fontSize: 9, italic: true, color: C.muted });
  markTransition(slide, 'l');
}

// 04 — Who benefits
{
  const slide = page('Penerima manfaat', 4);
  title(slide, '03 / Penerima manfaat', 'Tiga kelompok, tiga kebutuhan yang berbeda', 'Fokus produk adalah calon pengusaha dan pemilik UMKM; pengembang/operator adalah pengguna pendukung untuk menguji sistem.');
  const users = [
    { x: 0.82, title: 'Calon pengusaha', need: '“Saya ingin mulai, tetapi belum tahu usaha apa yang sesuai.”', helps: ['Menyaring ide menurut modal dan kemampuan.', 'Melihat asumsi dan risiko sebelum mencoba.', 'Menyusun eksperimen kecil pertama.'], fill: C.forest, color: C.white, accent: C.gold },
    { x: 4.92, title: 'Pemilik UMKM', need: '“Saya ingin memahami biaya dan langkah berikutnya.”', helps: ['Merinci input harga dan biaya sendiri.', 'Membandingkan skenario penjualan.', 'Menyimpan hasil dan bahan promosi.'], fill: C.cream, color: C.ink, accent: C.coral },
    { x: 9.02, title: 'Pengembang / operator', need: '“Saya perlu menguji alur sebelum integrasi penuh.”', helps: ['Menguji registry dan workflow mock.', 'Meninjau batas akses dan proses.', 'Membedakan demo dari kemampuan live.'], fill: C.pale, color: C.ink, accent: C.blue },
  ];
  users.forEach((u) => {
    rect(slide, u.x, 2.52, 3.48, 3.75, u.fill);
    text(slide, u.title, u.x + 0.25, 2.82, 2.98, 0.44, { fontFace: HEAD, fontSize: 19, bold: true, color: u.color });
    text(slide, u.need, u.x + 0.25, 3.45, 2.94, 0.64, { fontSize: 11, italic: true, color: u.color, valign: 'top' });
    rule(slide, u.x + 0.25, 4.2, u.x + 3.17, 4.2, u.accent, 1.3);
    u.helps.forEach((h, i) => bullet(slide, h, u.x + 0.25, 4.45 + i * 0.49, 2.95, { color: u.color, dot: u.accent, fontSize: 10.5, h: 0.42 }));
  });
  text(slide, 'Bukan pengganti pendamping usaha, akuntan, riset pasar, atau keputusan pemilik usaha.', 0.84, 6.47, 11.5, 0.25, { fontSize: 10, bold: true, color: C.muted, align: 'center' });
  markTransition(slide, 'r');
}

// 05 — User journey
{
  const slide = page('Alur penggunaan', 5);
  title(slide, '04 / Alur penggunaan', 'Dari profil usaha sampai langkah yang bisa dicoba', 'Setiap keputusan penting tetap dilakukan oleh pengguna. Aplikasi tidak memulai transaksi atau menghubungi pelanggan.');
  const steps = [
    { n: '1', t: 'Ceritakan kondisi', d: 'Tujuan, modal, minat, lokasi, target pelanggan, kemampuan, kendala.' },
    { n: '2', t: 'Tinjau alternatif', d: 'Baca ide, alasan, alokasi asumsi, risiko, dan batasan.' },
    { n: '3', t: 'Pilih satu ide', d: 'Pilih yang ingin dikembangkan; pilihan tetap bisa ditinjau.' },
    { n: '4', t: 'Lengkapi angka', d: 'Masukkan biaya dan harga yang diketahui; data kosong tidak direka.' },
    { n: '5', t: 'Simpan & uji', d: 'Buka laporan, ekspor PDF, lalu validasi asumsi di lapangan.' },
  ];
  rule(slide, 1.1, 3.05, 12.0, 3.05, C.gold, 2);
  steps.forEach((s, i) => {
    const x = 0.82 + i * 2.48;
    circle(slide, x + 0.08, 2.78, 0.54, i === 4 ? C.coral : C.forest);
    text(slide, s.n, x + 0.08, 2.91, 0.54, 0.2, { fontFace: HEAD, fontSize: 15, bold: true, color: C.white, align: 'center' });
    text(slide, s.t, x, 3.58, 2.2, 0.48, { fontFace: HEAD, fontSize: 16, bold: true, color: C.ink, valign: 'top' });
    text(slide, s.d, x, 4.17, 2.17, 0.92, { fontSize: 10.5, color: C.muted, valign: 'top' });
  });
  rect(slide, 0.84, 5.7, 11.58, 0.58, C.yellow);
  text(slide, 'CATATAN', 1.07, 5.89, 0.86, 0.17, { fontSize: 8, bold: true, color: C.coral, charSpacing: 0.6 });
  text(slide, 'Hasil analisis “selesai” artinya pemrosesan selesai, bukan bisnis sudah dinyatakan layak.', 2.08, 5.83, 9.95, 0.27, { fontSize: 11, bold: true, color: C.ink });
  markTransition(slide, 'l');
}

// 06 — Inputs and outputs
{
  const slide = page('Analisis bisnis', 6);
  title(slide, '05 / Analisis bisnis', 'Apa yang dimasukkan, dan apa yang didapat?', 'Form dirancang untuk menjelaskan konteks usaha. Ia tidak meminta pengguna memasukkan API key atau data sensitif.');
  rect(slide, 0.82, 2.44, 5.38, 3.72, C.pale);
  rect(slide, 7.12, 2.44, 5.38, 3.72, C.forest);
  tag(slide, 'MASUKAN PENGGUNA', 1.12, 2.76, 2.12, C.forest);
  tag(slide, 'HASIL YANG DITINJAU', 7.42, 2.76, 2.18, C.coral);
  const inputs = ['Tujuan: mencari / mengembangkan ide', 'Modal, minat, lokasi, pelanggan', 'Kemampuan, sumber daya, kendala', 'Status usaha dan ide awal bila ada'];
  const outputs = ['Ringkasan dan alternatif ide', 'Alasan, asumsi, risiko, dan alokasi modal ilustratif', 'Langkah validasi awal', 'Draf rencana setelah ide dipilih'];
  inputs.forEach((v, i) => bullet(slide, v, 1.14, 3.34 + i * 0.56, 4.7, { fontSize: 11, dot: C.coral, h: 0.43 }));
  outputs.forEach((v, i) => bullet(slide, v, 7.45, 3.34 + i * 0.56, 4.7, { fontSize: 11, dot: C.gold, color: C.white, h: 0.43 }));
  text(slide, 'MOCK tetap pilihan default dan menghasilkan template uji, bukan rekomendasi personal.', 1.13, 5.77, 4.72, 0.25, { fontSize: 9, bold: true, color: C.forest2 });
  text(slide, 'Output diperiksa manusia. Sumber data pasar eksternal tidak diambil otomatis.', 7.44, 5.77, 4.7, 0.25, { fontSize: 9, bold: true, color: 'F5D996' });
  markTransition(slide, 'r');
}

// 07 — Idea to action
{
  const slide = page('Dari ide ke rencana', 7);
  title(slide, '06 / Membandingkan ide', 'Rekomendasi yang baik perlu menunjukkan alasan dan keraguannya', 'Hasil terstruktur memberi pengguna bahan untuk menilai, bukan hanya sebuah judul usaha.');
  const parts = [
    { x: 0.85, w: 2.72, title: 'ALASAN', body: 'Mengapa ide ini mungkin cocok dengan minat, modal, atau sumber daya yang dicatat.', color: C.forest, fill: C.pale },
    { x: 3.98, w: 2.72, title: 'ASUMSI', body: 'Hal yang dianggap benar sementara; perlu dicek sebelum dijadikan rencana.', color: C.blue, fill: 'E3ECEE' },
    { x: 7.11, w: 2.72, title: 'RISIKO', body: 'Apa yang dapat membuat ide sulit dijalankan atau berbeda dari perkiraan.', color: C.coral, fill: C.rose },
    { x: 10.24, w: 2.25, title: 'UJI KECIL', body: 'Langkah berikut dengan kriteria hasil yang dapat diamati.', color: '9A742D', fill: C.yellow },
  ];
  parts.forEach((p, i) => {
    rect(slide, p.x, 2.65, p.w, 2.82, p.fill);
    text(slide, String(i + 1).padStart(2, '0'), p.x + 0.23, 2.93, 0.5, 0.32, { fontFace: HEAD, fontSize: 18, bold: true, color: p.color });
    text(slide, p.title, p.x + 0.23, 3.46, p.w - 0.45, 0.28, { fontSize: 9, bold: true, color: p.color, charSpacing: 0.6 });
    text(slide, p.body, p.x + 0.23, 3.95, p.w - 0.45, 1.05, { fontSize: 11, color: C.ink, valign: 'top' });
    if (i < parts.length - 1) text(slide, '›', p.x + p.w + 0.08, 3.83, 0.35, 0.45, { fontFace: HEAD, fontSize: 26, bold: true, color: C.coral, align: 'center' });
  });
  rect(slide, 0.86, 5.86, 11.55, 0.49, C.cream);
  text(slide, 'Rencana usaha adalah draf. Pengguna memilih ide dan meninjau asumsi sebelum bertindak.', 1.09, 5.99, 11.0, 0.22, { fontSize: 10.5, bold: true, color: C.ink, align: 'center' });
  markTransition(slide, 'l');
}

// 08 — Financial reasoning
{
  const slide = page('Biaya & laporan', 8);
  title(slide, '07 / Biaya dan laporan', 'Angka berasal dari pengguna; perhitungan dibuat terbuka', 'Editor biaya dapat melengkapi laporan lama tanpa mengulang AI. Data yang belum diketahui tetap kosong, bukan dianggap nol.');
  rect(slide, 0.82, 2.48, 3.5, 3.58, C.forest);
  text(slide, 'CONTOH ALUR\nPERHITUNGAN', 1.12, 2.84, 2.9, 0.62, { fontSize: 9, bold: true, color: C.gold, charSpacing: 0.7, valign: 'top' });
  text(slide, 'Bahan\n+ biaya usaha\n+ harga jual', 1.12, 3.69, 2.84, 1.26, { fontFace: HEAD, fontSize: 24, bold: true, color: C.white, valign: 'top' });
  text(slide, 'Semua nilai diisi pemilik usaha.', 1.12, 5.42, 2.84, 0.27, { fontSize: 10, color: 'D7E3D9' });
  const calculations = [
    ['01', 'Biaya per unit', 'Bahan terpakai dan biaya yang dimasukkan pengguna.'],
    ['02', 'Skenario penjualan', 'Sepi / target / ramai, mengikuti angka target pengguna.'],
    ['03', 'Laba operasional', 'Omzet dikurangi biaya operasional yang diketahui.'],
    ['04', 'Titik impas', 'Estimasi unit terjual harian dari biaya dan harga input.'],
  ];
  calculations.forEach((c, i) => {
    const y = 2.53 + i * 0.83;
    text(slide, c[0], 4.88, y, 0.42, 0.28, { fontFace: HEAD, fontSize: 15, bold: true, color: C.coral });
    text(slide, c[1], 5.46, y, 2.15, 0.28, { fontSize: 12, bold: true, color: C.ink });
    text(slide, c[2], 7.74, y - 0.01, 4.12, 0.47, { fontSize: 10.5, color: C.muted, valign: 'top' });
    if (i < 3) rule(slide, 4.88, y + 0.58, 12.0, y + 0.58);
  });
  tag(slide, 'Bukan laba bersih akuntansi', 4.9, 6.02, 2.64, C.rose, C.forest);
  tag(slide, 'Bukan jaminan keuntungan', 7.72, 6.02, 2.45, C.yellow, C.forest);
  markTransition(slide, 'r');
}

// 09 — Product progress by milestones
{
  const slide = page('Tanggal & bukti', 9);
  title(slide, '08 / Tanggal dan bukti', 'Apa yang diketahui dari catatan proyek?', 'Tanggal berikut adalah tanggal audit atau pembaruan yang tercantum di dokumentasi, bukan tanggal mulai keseluruhan proyek.');
  const dates = [
    { x: 0.88, date: '16 OKTOBER 2026', title: 'Audit fondasi', body: 'Tahap 0–3 dinyatakan lulus sebagai prototipe interaktif; bukan siap produksi.', color: C.forest, fill: C.pale },
    { x: 4.91, date: '16 OKTOBER 2026', title: 'Tahap 4–5 diuji', body: 'Registry agent dan Task Management demo memiliki catatan verifikasi bertanggal.', color: C.blue, fill: 'E3ECEE' },
    { x: 8.94, date: '17 OKTOBER 2026', title: 'OpenAI terintegrasi', body: 'Tes teknis memakai respons tiruan; API key belum ada dan provider live belum diuji.', color: C.coral, fill: C.rose },
  ];
  rule(slide, 1.18, 3.06, 12.03, 3.06, C.gold, 2.2);
  dates.forEach((d) => {
    circle(slide, d.x + 0.18, 2.78, 0.56, d.color);
    circle(slide, d.x + 0.35, 2.95, 0.22, C.white);
    rect(slide, d.x, 3.62, 3.48, 2.2, d.fill);
    text(slide, d.date, d.x + 0.22, 3.86, 2.98, 0.22, { fontSize: 8.5, bold: true, color: d.color, charSpacing: 0.55 });
    text(slide, d.title, d.x + 0.22, 4.25, 2.99, 0.38, { fontFace: HEAD, fontSize: 18, bold: true, color: C.ink });
    text(slide, d.body, d.x + 0.22, 4.78, 2.98, 0.74, { fontSize: 10.5, color: C.muted, valign: 'top' });
  });
  rect(slide, 0.9, 6.12, 11.4, 0.43, C.yellow);
  text(slide, 'README terbaru menyebut Tahap 11 selesai; tanggal penyelesaian Tahap 11 tidak tercatat.', 1.12, 6.24, 10.98, 0.19, { fontSize: 9.5, bold: true, color: C.ink, align: 'center' });
  markTransition(slide, 'l');
}

// 10 — Status metrics
{
  const slide = page('Snapshot progres', 10);
  title(slide, '09 / Progres saat ini', 'Katalog status mencatat 17 fitur penuh, 10 parsial, dan 4 belum ada', 'Dihitung dari 31 entri di `FEATURE_STATUS`. Rasio ini bukan persentase waktu, mutu, atau kesiapan keseluruhan produk.');
  const bx = 0.9, by = 2.55, bw = 11.45, bh = 0.52;
  rect(slide, bx, by, bw * 17 / 31, bh, C.forest);
  rect(slide, bx + bw * 17 / 31, by, bw * 10 / 31, bh, C.gold);
  rect(slide, bx + bw * 27 / 31, by, bw * 4 / 31, bh, C.coral);
  text(slide, '17 / 31', bx + 0.12, by + 0.13, 1.4, 0.2, { fontSize: 10, bold: true, color: C.white });
  const metrics = [
    { x: 0.9, value: '17', label: 'Terimplementasi', percent: '55%', color: C.forest, fill: C.pale },
    { x: 4.89, value: '10', label: 'Parsial / demo', percent: '32%', color: '92702B', fill: C.yellow },
    { x: 8.88, value: '4', label: 'Belum ada', percent: '13%', color: C.coral, fill: C.rose },
  ];
  metrics.forEach((m) => {
    rect(slide, m.x, 3.48, 3.48, 1.36, m.fill);
    text(slide, m.value, m.x + 0.22, 3.67, 0.82, 0.73, { fontFace: HEAD, fontSize: 38, bold: true, color: m.color });
    text(slide, m.label, m.x + 1.13, 3.7, 2.12, 0.3, { fontSize: 12, bold: true, color: C.ink });
    text(slide, m.percent, m.x + 1.13, 4.1, 1.5, 0.24, { fontSize: 10, color: C.muted });
  });
  text(slide, 'Catatan pembacaan', 0.94, 5.4, 2.2, 0.28, { fontFace: HEAD, fontSize: 15, bold: true, color: C.forest });
  bullet(slide, 'Parsial mencakup alur simulasi, executor mock, dan provider yang belum live-verified.', 3.12, 5.32, 8.85, { fontSize: 10.5, h: 0.37 });
  bullet(slide, 'Entri katalog bukan ukuran seberapa besar manfaat bagi pengguna.', 3.12, 5.82, 8.85, { fontSize: 10.5, h: 0.37, dot: C.blue });
  markTransition(slide, 'r');
}

// 11 — What is complete and what is not
{
  const slide = page('Rincian status', 11);
  title(slide, '10 / Rincian progres', 'Sudah bisa dipakai di prototipe, masih demo, dan masih perlu dibangun', 'Pemisahan ini penting agar fitur simulasi tidak dianggap sebagai layanan AI atau infrastruktur produksi.');
  const columns = [
    { x: 0.84, w: 3.72, color: C.forest, fill: C.pale, head: 'SUDAH BERFUNGSI', examples: ['Analisis tersimpan lokal dengan SQLite.', 'Riwayat, backup, dan pemulihan.', 'Rincian biaya dan kalkulasi deterministik.', 'Laporan PDF, cetak, dan desain promosi.'] },
    { x: 4.81, w: 3.72, color: '92702B', fill: C.yellow, head: 'PARSIAL / SIMULASI', examples: ['Kantor 3D dan aktivitas dashboard.', 'Agent MVP memakai executor mock.', 'Task dan workflow demo dalam memori.', 'Provider AI opt-in; hasil live belum diuji.'] },
    { x: 8.78, w: 3.72, color: C.coral, fill: C.rose, head: 'BELUM DIBANGUN', examples: ['Ekspor PPT langsung dari aplikasi.', 'Login akun dan workspace produksi.', 'PostgreSQL dan job processing durable.', 'Riset pasar otomatis yang tervalidasi.'] },
  ];
  columns.forEach((c) => {
    rect(slide, c.x, 2.5, c.w, 3.84, c.fill);
    text(slide, c.head, c.x + 0.24, 2.82, c.w - 0.48, 0.24, { fontSize: 9, bold: true, color: c.color, charSpacing: 0.65 });
    rule(slide, c.x + 0.24, 3.24, c.x + c.w - 0.24, 3.24, c.color, 1.2);
    c.examples.forEach((e, i) => bullet(slide, e, c.x + 0.24, 3.53 + i * 0.62, c.w - 0.46, { fontSize: 10, h: 0.52, dot: c.color }));
  });
  text(slide, 'Berkas presentasi ini dibuat sebagai laporan proyek; fitur ekspor PPT belum tersedia di dalam aplikasi.', 0.9, 6.52, 11.4, 0.22, { fontSize: 9.5, italic: true, color: C.muted, align: 'center' });
  markTransition(slide, 'l');
}

// 12 — AI readiness
{
  const slide = page('Kesiapan AI', 12);
  title(slide, '11 / Kesiapan AI', 'Integrasi teknis bukan bukti bahwa rekomendasi sudah akurat', 'Jalur OpenAI, Gemini, dan Copilot tersedia dengan izin pengguna; MOCK tetap default untuk mencegah klaim atau biaya tanpa sengaja.');
  rect(slide, 0.86, 2.45, 3.12, 3.58, C.forest);
  text(slide, 'MODE DEFAULT', 1.16, 2.81, 2.3, 0.2, { fontSize: 9, bold: true, color: C.gold, charSpacing: 0.8 });
  text(slide, 'MOCK', 1.13, 3.25, 2.45, 0.8, { fontFace: HEAD, fontSize: 43, bold: true, color: C.white });
  text(slide, 'Template untuk menguji alur. Bukan analisis personal dan bukan hasil riset pasar.', 1.16, 4.35, 2.38, 0.86, { fontSize: 12, color: 'D3DFD6', valign: 'top' });
  const aiFacts = [
    ['Integrasi', 'OpenAI, Gemini, dan Copilot dapat dipilih setelah konfigurasi dan consent.'],
    ['Pengujian', 'Transport AI diuji dengan respons tiruan; Copilot metadata check tidak mengirim prompt.'],
    ['Status live', 'Kualitas hasil, kuota/tagihan, dan kecocokan rekomendasi belum diverifikasi.'],
    ['Kontrol', 'Tidak ada fallback diam-diam ke MOCK; hasil eksternal tetap perlu ditinjau manusia.'],
  ];
  aiFacts.forEach((a, i) => {
    const y = 2.53 + i * 0.83;
    text(slide, a[0].toUpperCase(), 4.54, y, 1.45, 0.2, { fontSize: 8.5, bold: true, color: i === 2 ? C.coral : C.forest2, charSpacing: 0.5 });
    text(slide, a[1], 6.16, y - 0.02, 5.76, 0.48, { fontSize: 10.5, color: C.ink, valign: 'top' });
    if (i < 3) rule(slide, 4.54, y + 0.62, 12.05, y + 0.62);
  });
  rect(slide, 4.54, 6.02, 7.48, 0.45, C.rose);
  text(slide, 'Kesimpulan: siap uji terbatas setelah izin; belum siap mengklaim AI layak untuk keputusan bisnis.', 4.76, 6.14, 7.03, 0.18, { fontSize: 9, bold: true, color: C.ink });
  markTransition(slide, 'r');
}

// 13 — Guardrails
{
  const slide = page('Batas dan perlindungan', 13);
  title(slide, '12 / Batas dan perlindungan', 'Apa yang belum dilakukan sistem?', 'Batas yang terlihat membantu pengguna memakai hasil secara lebih bertanggung jawab.');
  const guardrails = [
    { n: '01', title: 'Tidak meneliti pasar otomatis', body: 'Harga, keramaian lokasi, pesaing, dan kebutuhan pelanggan tidak dianggap benar tanpa bukti pengguna.' },
    { n: '02', title: 'Tidak menjalankan usaha', body: 'Tidak ada transaksi, publikasi promosi, pengiriman pesan, atau aksi eksternal otomatis.' },
    { n: '03', title: 'Tidak menjamin hasil', body: 'Kalkulasi bukan laba bersih akuntansi, proyeksi penjualan, atau jaminan keuntungan.' },
    { n: '04', title: 'Belum untuk deployment publik', body: 'Belum ada login akun produksi, multi-user, atau queue durable lintas restart.' },
  ];
  guardrails.forEach((g, i) => {
    const y = 2.44 + i * 0.91;
    circle(slide, 0.91, y + 0.03, 0.39, i < 2 ? C.forest : C.coral);
    text(slide, g.n, 0.91, y + 0.14, 0.39, 0.13, { fontSize: 7.5, bold: true, color: C.white, align: 'center' });
    text(slide, g.title, 1.57, y, 3.13, 0.38, { fontFace: HEAD, fontSize: 15, bold: true, color: C.ink });
    text(slide, g.body, 4.9, y - 0.01, 7.06, 0.52, { fontSize: 11, color: C.muted, valign: 'top' });
    if (i < 3) rule(slide, 1.57, y + 0.68, 12.0, y + 0.68);
  });
  rect(slide, 0.9, 6.24, 11.28, 0.38, C.yellow);
  text(slide, 'Hasil adalah bahan pertimbangan; validasi lapangan dan keputusan tetap di tangan pemilik usaha.', 1.14, 6.34, 10.8, 0.17, { fontSize: 9.5, bold: true, color: C.ink, align: 'center' });
  markTransition(slide, 'l');
}

// 14 — Roadmap
{
  const slide = page('Langkah berikutnya', 14);
  title(slide, '13 / Langkah berikutnya', 'Urutan kerja yang disarankan: buktikan manfaat sebelum memperbesar sistem', 'Ini rekomendasi prioritas dari temuan dan batas proyek, bukan jadwal kerja yang sudah disahkan.');
  const roadmap = [
    { x: 0.86, n: '01', title: 'Uji kualitas', d: 'Jalankan beberapa analisis provider live dengan persetujuan dan data non-sensitif.', color: C.coral, fill: C.rose },
    { x: 3.99, n: '02', title: 'Temui pengguna', d: 'Uji alur bersama calon pengusaha dan UMKM; catat bagian yang jelas atau membingungkan.', color: C.forest, fill: C.pale },
    { x: 7.12, n: '03', title: 'Siapkan produksi', d: 'Putuskan identitas pengguna, akses, database, queue, backup, dan kebijakan retensi.', color: C.blue, fill: 'E3ECEE' },
    { x: 10.25, n: '04', title: 'Rilis terbatas', d: 'Mulai kecil, pantau penggunaan, biaya, insiden, dan hasil validasi.', color: '92702B', fill: C.yellow },
  ];
  roadmap.forEach((r, i) => {
    rect(slide, r.x, 2.53, 2.23, 3.37, r.fill);
    text(slide, 'PRIORITAS ' + r.n, r.x + 0.19, 2.82, 1.85, 0.18, { fontSize: 8, bold: true, color: r.color, charSpacing: 0.5 });
    text(slide, r.title, r.x + 0.19, 3.27, 1.84, 0.62, { fontFace: HEAD, fontSize: 17, bold: true, color: C.ink, valign: 'top' });
    text(slide, r.d, r.x + 0.19, 4.1, 1.84, 1.34, { fontSize: 10.5, color: C.muted, valign: 'top' });
    if (i < roadmap.length - 1) text(slide, '›', r.x + 2.34, 3.76, 0.46, 0.45, { fontFace: HEAD, fontSize: 26, bold: true, color: C.coral, align: 'center' });
  });
  rect(slide, 0.9, 6.16, 11.32, 0.43, C.forest);
  text(slide, 'Pertanyaan gerbang: apakah pengguna mengambil langkah yang lebih jelas setelah memakai Rintis AI?', 1.14, 6.29, 10.8, 0.17, { fontSize: 9.5, bold: true, color: C.white, align: 'center' });
  markTransition(slide, 'r');
}

// 15 — Evidence and method
{
  const slide = page('Sumber informasi', 15);
  title(slide, '14 / Sumber dan cara membaca', 'Status dirangkum dari spesifikasi dan catatan implementasi', 'Dokumen sumber membedakan implementasi, simulasi, integrasi parsial, dan fitur yang belum tersedia.');
  const sources = [
    ['Tujuan produk & pengguna', 'docs/spesifikasi-produk.md dan README.md'],
    ['Hitungan status 17 / 10 / 4', 'src/features/status/feature-status.ts (31 entri)'],
    ['Tanggal audit prototipe', 'docs/kriteria-penerimaan.md (16 Oktober 2026)'],
    ['Tahap 10 / integrasi OpenAI', 'docs/tahap-10-ai-nyata.md (catatan 17 Oktober 2026)'],
    ['Laporan PDF / batas klaim', 'docs/tahap-11-laporan-pdf.md'],
    ['Ringkasan tahap terkini', 'README.md: Tahap 11 selesai; tanpa tanggal selesai spesifik'],
  ];
  sources.forEach((s, i) => {
    const y = 2.42 + i * 0.59;
    text(slide, s[0], 0.92, y, 3.28, 0.27, { fontSize: 10.5, bold: true, color: C.ink });
    text(slide, s[1], 4.42, y, 7.52, 0.27, { fontSize: 10, color: C.muted });
    if (i < sources.length - 1) rule(slide, 0.92, y + 0.43, 11.94, y + 0.43);
  });
  rect(slide, 0.92, 6.15, 11.02, 0.47, C.yellow);
  text(slide, 'Tanggal mulai proyek tidak ditemukan pada dokumen yang diperiksa; presentasi tidak menebaknya.', 1.16, 6.28, 10.54, 0.18, { fontSize: 9.5, bold: true, color: C.ink, align: 'center' });
  markTransition(slide, 'l');
}

// 16 — Closing
{
  const slide = page('Penutup', 16, true);
  title(slide, '15 / Penutup', 'Bantu orang berpikir lebih jernih sebelum mengambil risiko.', 'Pilih ide. Pahami asumsi. Uji langkah kecil.', { dark: true, titleSize: 31, titleH: 1.02, subY: 2.0, accent: C.gold });
  pictureLogo(slide, 0.86, 3.15, 0.82, 0.82);
  text(slide, 'RINTIS AI', 1.9, 3.23, 3.4, 0.3, { fontSize: 14, bold: true, color: C.white, charSpacing: 1.1 });
  text(slide, 'Temukan peluang. Rintis dengan arah.', 1.9, 3.66, 5.6, 0.28, { fontSize: 12, color: 'D5E0D8' });
  rect(slide, 8.57, 2.65, 3.85, 2.52, C.cream);
  text(slide, 'DISUSUN OLEH', 8.9, 3.05, 3.2, 0.2, { fontSize: 8.5, bold: true, color: C.coral, charSpacing: 0.8, align: 'center' });
  text(slide, 'Alamsyah\nSahlan', 8.88, 3.48, 3.24, 0.88, { fontFace: HEAD, fontSize: 26, bold: true, color: C.forest, align: 'center' });
  text(slide, '20 Oktober 2026', 0.88, 5.65, 3.8, 0.28, { fontSize: 10, color: 'B8CCC0' });
  text(slide, 'Keputusan usaha tetap milik manusia. Validasi lapangan tetap menjadi sumber bukti.', 0.88, 6.1, 7.15, 0.42, { fontSize: 11, bold: true, color: C.white });
  markTransition(slide, 'r');
}

async function main() {
  if (!fs.existsSync(logoPath)) throw new Error('Logo proyek tidak ditemukan: ' + logoPath);
  const outPath = path.resolve('Laporan-Progres-Rintis-AI-Alamsyah-Sahlan-Revisi-20-Oktober-2026.pptx');
  await pptx.writeFile({ fileName: outPath, compression: true });

  const zip = await JSZip.loadAsync(fs.readFileSync(outPath));
  const slideFiles = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  for (const slidePath of slideFiles) {
    const index = Number(slidePath.match(/slide(\d+)\.xml$/)[1]);
    const dir = pptx._slides[index - 1]?._rintisTransition || (index % 2 ? 'l' : 'r');
    const xml = await zip.file(slidePath).async('string');
    const transition = `<p:transition spd="med" advClick="1"><p:push dir="${dir}"/></p:transition>`;
    const updated = xml.replace('<p:clrMapOvr', `${transition}<p:clrMapOvr`);
    if (updated === xml) throw new Error('Transisi tidak dapat ditambahkan: ' + slidePath);
    zip.file(slidePath, updated);
  }
  fs.writeFileSync(outPath, await zip.generateAsync({
    type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 7 },
  }));

  const result = await JSZip.loadAsync(fs.readFileSync(outPath));
  const finalSlides = Object.keys(result.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  let transitions = 0;
  const allText = [];
  for (const slidePath of finalSlides) {
    const xml = await result.file(slidePath).async('string');
    if (xml.includes('<p:push')) transitions += 1;
    allText.push(xml);
  }
  const joined = allText.join('\n').toLowerCase();
  for (const required of ['alamsyah sahlan', '20 oktober 2026', '17', '10', '4', 'umkm', 'openai', 'tahap 11']) {
    if (!joined.includes(required)) throw new Error('Konten presentasi tidak lengkap: ' + required);
  }
  if (finalSlides.length !== 16 || transitions !== 16) {
    throw new Error(`Validasi struktur gagal: ${finalSlides.length} slide dan ${transitions} transisi.`);
  }
  console.log(`PPTX revisi siap: ${outPath}`);
  console.log(`${finalSlides.length} slide; ${transitions} transisi push; logo asli proyek disertakan.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
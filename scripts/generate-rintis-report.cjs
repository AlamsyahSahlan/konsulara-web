const fs = require('node:fs');
const path = require('node:path');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');

const pptx = new pptxgen();
pptx.layout = 'LAYOUT_WIDE';
pptx.author = 'Alamsyah Sahlan';
pptx.subject = 'Laporan alasan ide, penerima manfaat, dan progres pengembangan Rintis AI';
pptx.title = 'Laporan Progres Pengembangan Rintis AI';
pptx.company = 'Rintis AI';
pptx.lang = 'id-ID';
pptx.theme = {
  headFontFace: 'Fraunces',
  bodyFontFace: 'Aptos',
  lang: 'id-ID',
};
pptx.defineLayout({ name: 'RINTIS_WIDE', width: 13.333, height: 7.5 });
pptx.layout = 'RINTIS_WIDE';
pptx.margin = 0;
pptx.subject = 'Laporan progres produk, status implementasi dan arah lanjutan';

const C = {
  ink: '173B35',
  forest: '123D36',
  forest2: '1E5A4D',
  cream: 'F5F0E5',
  paper: 'FCFAF5',
  gold: 'D7A64A',
  coral: 'E8785C',
  blue: '477C87',
  text: '1C302C',
  muted: '66756F',
  line: 'DADFD7',
  pale: 'E7EDE5',
  white: 'FFFFFF',
  rose: 'F7E6DF',
  yellow: 'F3E9CE',
};
const FONT_HEAD = 'Fraunces';
const FONT_BODY = 'Aptos';
const ST = pptx.ShapeType;

function addText(slide, value, x, y, w, h, opts = {}) {
  slide.addText(value, {
    x, y, w, h,
    fontFace: opts.fontFace || FONT_BODY,
    fontSize: opts.fontSize || 16,
    color: opts.color || C.text,
    bold: opts.bold || false,
    margin: 0,
    breakLine: false,
    valign: opts.valign || 'mid',
    align: opts.align || 'left',
    fit: 'shrink',
    paraSpaceAfterPt: 0,
    charSpacing: 0,
    transparency: opts.transparency || 0,
    italic: opts.italic || false,
    isTextBox: true,
    ...opts,
  });
}

function box(slide, x, y, w, h, fill, line = fill, opts = {}) {
  slide.addShape(opts.round ? ST.roundRect : ST.rect, {
    x, y, w, h,
    rectRadius: 0.06,
    line: { color: line, transparency: opts.lineTransparency ?? 100, width: opts.lineWidth || 0.8 },
    fill: { color: fill, transparency: opts.transparency || 0 },
    radius: 0.06,
  });
}

function line(slide, x1, y1, x2, y2, color = C.line, width = 1, dash) {
  slide.addShape(ST.line, {
    x: x1, y: y1, w: x2 - x1, h: y2 - y1,
    line: { color, width, ...(dash ? { dashType: dash } : {}) },
  });
}

function dot(slide, x, y, size, color) {
  slide.addShape(ST.ellipse, { x, y, w: size, h: size, line: { color, transparency: 100 }, fill: { color } });
}

function label(slide, value, x, y, opts = {}) {
  const w = opts.w || Math.max(0.9, value.length * 0.085 + 0.34);
  box(slide, x, y, w, opts.h || 0.3, opts.fill || C.pale);
  addText(slide, value, x + 0.1, y + 0.01, w - 0.2, (opts.h || 0.3) - 0.02, {
    fontSize: opts.fontSize || 9,
    color: opts.color || C.forest,
    bold: true,
    charSpacing: 0.25,
  });
  return w;
}

function base(slide, index, section, dark = false) {
  slide.background = { color: dark ? C.forest : C.paper };
  const fg = dark ? 'D9E3D8' : C.muted;
  line(slide, 0.62, 7.02, 12.71, 7.02, dark ? '46665D' : C.line, 0.7);
  addText(slide, 'RINTIS AI  /  ' + section.toUpperCase(), 0.64, 7.11, 7.8, 0.17, {
    fontSize: 8, bold: true, color: fg, charSpacing: 0.55,
  });
  addText(slide, String(index).padStart(2, '0'), 12.1, 7.08, 0.58, 0.22, {
    fontSize: 10, bold: true, color: dark ? C.gold : C.forest, align: 'right',
  });
}

function heading(slide, eyebrow, title, subtitle, opts = {}) {
  const dark = opts.dark || false;
  const primary = dark ? C.white : C.ink;
  const secondary = dark ? 'D6E0D8' : C.muted;
  addText(slide, eyebrow.toUpperCase(), 0.72, 0.48, 9, 0.23, {
    fontSize: 10, bold: true, color: opts.accent || C.coral, charSpacing: 1.2,
  });
  addText(slide, title, 0.72, 0.84, 11.7, 0.64, {
    fontFace: FONT_HEAD, fontSize: opts.titleSize || 31, bold: true, color: primary,
  });
  if (subtitle) addText(slide, subtitle, 0.75, 1.55, 11.35, 0.38, { fontSize: 13, color: secondary });
}

function addPage(slide, index, section, dark = false) {
  base(slide, index, section, dark);
}

function drawMark(slide, x, y, scale = 1) {
  box(slide, x, y, 0.66 * scale, 0.66 * scale, C.gold);
  addText(slide, 'R', x + 0.07 * scale, y + 0.015 * scale, 0.52 * scale, 0.58 * scale, {
    fontFace: FONT_HEAD, fontSize: 29 * scale, bold: true, color: C.forest,
    align: 'center',
  });
  line(slide, x + 0.41 * scale, y + 0.15 * scale, x + 0.56 * scale, y + 0.01 * scale, C.forest, 1.3 * scale);
  line(slide, x + 0.47 * scale, y + 0.12 * scale, x + 0.63 * scale, y + 0.13 * scale, C.forest, 1.3 * scale);
}

function pushTransition(slide, direction) {
  slide._rintisDirection = direction;
}

// 01 — Sampul
{
  const slide = pptx.addSlide();
  slide.background = { color: C.forest };
  box(slide, 8.55, 0, 4.79, 7.02, C.cream);
  box(slide, 8.55, 0, 0.09, 7.02, C.coral);
  drawMark(slide, 0.78, 0.62, 1.08);
  addText(slide, 'RINTIS AI', 1.62, 0.69, 3.6, 0.36, { fontSize: 16, bold: true, color: C.white, charSpacing: 1.5 });
  addText(slide, 'LAPORAN PROGRES\nPENGEMBANGAN PRODUK', 0.82, 1.72, 7.3, 1.45, {
    fontFace: FONT_HEAD, fontSize: 34, bold: true, color: C.white, valign: 'top',
  });
  line(slide, 0.85, 3.43, 2.22, 3.43, C.gold, 3.5);
  addText(slide, 'Temukan peluang.\nRintis dengan arah.', 0.85, 3.72, 6.6, 1.0, {
    fontFace: FONT_HEAD, fontSize: 25, color: 'F2D89C', valign: 'top',
  });
  addText(slide, 'ALAMSYAH SAHLAN', 0.87, 5.74, 5.7, 0.32, { fontSize: 13, bold: true, color: C.white, charSpacing: 1.3 });
  addText(slide, 'Laporan per 20 Oktober 2026', 0.87, 6.17, 5.7, 0.27, { fontSize: 11, color: 'CBD8CF' });
  addText(slide, '01', 11.25, 0.55, 1.1, 0.44, { fontFace: FONT_HEAD, fontSize: 29, bold: true, color: C.forest, align: 'right' });
  addText(slide, 'DARI IDE KE\nPROTOTIPE PRODUK', 9.12, 1.25, 3.45, 0.85, { fontSize: 11, bold: true, color: C.forest2, charSpacing: 1.1, valign: 'top' });
  line(slide, 9.14, 2.36, 12.36, 2.36, C.gold, 1.2);
  addText(slide, 'TAHAP', 9.14, 2.8, 1.3, 0.23, { fontSize: 10, bold: true, color: C.muted, charSpacing: 1.1 });
  addText(slide, '11', 9.08, 3.12, 2.05, 1.38, { fontFace: FONT_HEAD, fontSize: 88, bold: true, color: C.forest, valign: 'mid' });
  addText(slide, 'Laporan bisnis, PDF\ndan cetak selesai', 9.17, 4.65, 3.2, 0.8, { fontSize: 17, bold: true, color: C.ink, valign: 'top' });
  addText(slide, 'MOCK tetap default.\nKesiapan AI live belum terverifikasi.', 9.17, 6.12, 3.3, 0.55, { fontSize: 10, color: C.muted, valign: 'top' });
  pushTransition(slide, 'l');
}

// 02 — Executive summary
{
  const slide = pptx.addSlide(); addPage(slide, 2, 'Ringkasan');
  heading(slide, '01 / Ringkasan eksekutif', 'Rintis AI sudah menjadi prototipe produk yang utuh', 'Fondasi dan alur bisnis tersedia; kesiapan produksi dan mutu rekomendasi belum bisa diklaim.');
  const blocks = [
    { x: 0.75, n: '11', title: 'Tahap berjalan', body: 'Dokumentasi menyatakan Tahap 11 selesai: laporan, PDF A4, dan cetak.', fill: C.forest, color: C.white },
    { x: 4.9, n: '17', title: 'Fitur terimplementasi', body: 'Dari 31 entri katalog status, terverifikasi sebagai implementasi penuh.', fill: C.yellow, color: C.ink },
    { x: 9.05, n: '0', title: 'AI live terverifikasi', body: 'Integrasi tersedia, tetapi uji kualitas dengan provider nyata belum dilakukan.', fill: C.rose, color: C.ink },
  ];
  for (const b of blocks) {
    box(slide, b.x, 2.26, 3.55, 2.2, b.fill);
    addText(slide, b.n, b.x + 0.25, 2.47, 1.1, 0.9, { fontFace: FONT_HEAD, fontSize: 49, bold: true, color: b.color });
    addText(slide, b.title, b.x + 0.25, 3.44, 3.05, 0.32, { fontSize: 15, bold: true, color: b.color });
    addText(slide, b.body, b.x + 0.25, 3.83, 3.02, 0.48, { fontSize: 11, color: b.color, valign: 'top' });
  }
  box(slide, 0.75, 4.9, 11.85, 1.45, C.pale);
  addText(slide, 'KESIMPULAN', 1.02, 5.17, 1.65, 0.24, { fontSize: 10, bold: true, color: C.coral, charSpacing: 1 });
  addText(slide, 'Nilai utama produk: membantu orang berpikir lebih terstruktur sebelum mengambil risiko usaha, bukan menjanjikan usaha pasti untung.', 2.75, 5.08, 9.35, 0.82, { fontFace: FONT_HEAD, fontSize: 20, bold: true, color: C.ink, valign: 'mid' });
  pushTransition(slide, 'r');
}

// 03 — Why this idea
{
  const slide = pptx.addSlide(); addPage(slide, 3, 'Alasan ide');
  heading(slide, '02 / Alasan memilih ide', 'Memulai usaha sering berarti mengambil keputusan dengan informasi terbatas', 'Arah Rintis AI berangkat dari kebutuhan pendamping yang menimbang kondisi orangnya, bukan memberi resep seragam.');
  box(slide, 0.76, 2.22, 4.1, 3.92, C.forest);
  addText(slide, 'TANTANGAN', 1.08, 2.56, 1.9, 0.25, { fontSize: 10, bold: true, color: C.gold, charSpacing: 1.1 });
  addText(slide, '“Punya ide”\nbelum sama dengan\n“siap menjalankan”.', 1.07, 3.05, 3.38, 1.72, { fontFace: FONT_HEAD, fontSize: 28, bold: true, color: C.white, valign: 'top' });
  addText(slide, 'Modal, pelanggan, kemampuan, lokasi, dan risiko saling memengaruhi.', 1.1, 5.2, 3.22, 0.56, { fontSize: 13, color: 'D9E4DB', valign: 'top' });
  const reasons = [
    ['01', 'Kontekstual', 'Ide dinilai bersama modal, minat, lokasi, sumber daya, dan kendala pengguna.'],
    ['02', 'Lebih terukur', 'Alternatif dilengkapi asumsi, risiko, dan langkah validasi kecil.'],
    ['03', 'Berpihak pada keputusan', 'Tujuannya membantu menimbang langkah berikutnya, bukan mengambil alih keputusan.'],
  ];
  reasons.forEach((r, i) => {
    const y = 2.35 + i * 1.22;
    addText(slide, r[0], 5.35, y, 0.58, 0.38, { fontFace: FONT_HEAD, fontSize: 19, bold: true, color: C.coral });
    addText(slide, r[1], 6.08, y, 2.35, 0.36, { fontSize: 15, bold: true, color: C.ink });
    addText(slide, r[2], 8.46, y, 3.75, 0.7, { fontSize: 12, color: C.muted, valign: 'top' });
    if (i < 2) line(slide, 5.35, y + 0.9, 12.15, y + 0.9);
  });
  addText(slide, 'Catatan: alasan ini adalah dasar desain produk dalam dokumentasi, bukan hasil survei pasar atau wawancara yang telah dibuktikan.', 5.35, 6.18, 6.8, 0.35, { fontSize: 9, italic: true, color: C.muted });
  pushTransition(slide, 'l');
}

// 04 — Beneficiaries
{
  const slide = pptx.addSlide(); addPage(slide, 4, 'Penerima manfaat');
  heading(slide, '03 / Siapa yang dibantu', 'Dibangun untuk orang yang sedang menimbang langkah usaha berikutnya', 'Pengguna utama: calon pengusaha dan pemilik usaha kecil; operator memperoleh fondasi untuk menguji sistem.');
  const people = [
    { x: 0.78, num: '01', role: 'Calon pengusaha', desc: 'Mengevaluasi ide sesuai modal, minat, keterampilan, dan sumber daya yang dimiliki.', use: 'Cari peluang yang masuk akal untuk diuji.', fill: C.forest, color: C.white, accent: C.gold },
    { x: 4.93, num: '02', role: 'Pemilik UMKM', desc: 'Memahami kondisi usaha, biaya, pelanggan, pesaing, dan risiko sebelum bertindak.', use: 'Lengkapi asumsi dengan catatan dan angka sendiri.', fill: C.cream, color: C.ink, accent: C.coral },
    { x: 9.08, num: '03', role: 'Pengembang / operator', desc: 'Menguji fondasi agent dan workflow sebelum kemampuan pendamping nyata dibangun.', use: 'Bedakan simulasi dari fitur siap pakai.', fill: C.pale, color: C.ink, accent: C.blue },
  ];
  for (const p of people) {
    box(slide, p.x, 2.36, 3.55, 3.77, p.fill);
    addText(slide, p.num, p.x + 0.24, 2.62, 0.65, 0.42, { fontFace: FONT_HEAD, fontSize: 21, bold: true, color: p.accent });
    addText(slide, p.role, p.x + 0.24, 3.19, 3.02, 0.44, { fontFace: FONT_HEAD, fontSize: 18, bold: true, color: p.color });
    addText(slide, p.desc, p.x + 0.24, 3.83, 3.02, 0.95, { fontSize: 12, color: p.color, valign: 'top' });
    line(slide, p.x + 0.24, 4.98, p.x + 3.24, 4.98, p.accent, 1.2);
    addText(slide, p.use, p.x + 0.24, 5.19, 3.0, 0.56, { fontSize: 11, bold: true, color: p.color, valign: 'top' });
  }
  addText(slide, 'Produk tidak menggantikan akuntan, riset pasar, maupun keputusan pemilik usaha.', 0.83, 6.42, 11.7, 0.28, { fontSize: 10, color: C.muted, align: 'center' });
  pushTransition(slide, 'r');
}

// 05 — Product journey
{
  const slide = pptx.addSlide(); addPage(slide, 5, 'Alur produk');
  heading(slide, '04 / Cara kerja produk', 'Dari profil usaha menuju langkah uji yang bisa ditinjau manusia', 'Setiap tahap membangun konteks; angka dan observasi yang belum diketahui tetap ditandai belum diketahui.');
  const steps = [
    ['01', 'Pahami konteks', 'Modal, minat, pelanggan, lokasi, kemampuan, dan kendala.'],
    ['02', 'Jelajahi ide', 'Bandingkan alternatif, asumsi, risiko, dan kebutuhan modal.'],
    ['03', 'Pilih & rencanakan', 'Pengguna memilih ide; rencana tetap berupa draf untuk ditinjau.'],
    ['04', 'Hitung bersama', 'Masukkan biaya, harga, target, dan catatan lokasi sendiri.'],
    ['05', 'Bawa ke tindakan', 'Simpan laporan, ekspor PDF, atau buat materi promosi.'],
  ];
  line(slide, 1.25, 3.05, 12.05, 3.05, C.gold, 2.3);
  steps.forEach((s, i) => {
    const x = 0.78 + i * 2.48;
    dot(slide, x + 0.1, 2.86, 0.38, i === 4 ? C.coral : C.forest);
    addText(slide, s[0], x + 0.12, 2.96, 0.34, 0.14, { fontSize: 8, bold: true, color: C.white, align: 'center' });
    addText(slide, s[1], x, 3.51, 2.18, 0.47, { fontFace: FONT_HEAD, fontSize: 16, bold: true, color: C.ink, valign: 'top' });
    addText(slide, s[2], x, 4.1, 2.15, 1.02, { fontSize: 11.5, color: C.muted, valign: 'top' });
  });
  box(slide, 0.8, 5.66, 11.77, 0.68, C.rose);
  addText(slide, 'BATAS PENTING', 1.03, 5.88, 1.35, 0.2, { fontSize: 9, bold: true, color: C.coral, charSpacing: 0.7 });
  addText(slide, 'Tidak ada riset pasar otomatis, pembelian, publikasi, atau jaminan bahwa peluang akan menguntungkan.', 2.55, 5.81, 9.6, 0.33, { fontSize: 12, bold: true, color: C.ink });
  pushTransition(slide, 'l');
}

// 06 — Product scope
{
  const slide = pptx.addSlide(); addPage(slide, 6, 'Cakupan produk');
  heading(slide, '05 / Yang sudah dibangun', 'Bukan hanya layar: fondasi data, analisis, dan keluaran juga tersedia', 'Tampilan kantor 3D tetap ada, tetapi dipisahkan jelas dari pekerjaan bisnis yang tersimpan.');
  const cols = [
    { x: 0.78, color: C.forest, title: 'TEMUKAN', items: ['Form analisis usaha', 'Alternatif ide + risiko', 'Pilihan ide & draf rencana', 'Riwayat analisis SQLite'] },
    { x: 3.91, color: C.coral, title: 'PAHAMI', items: ['Rincian biaya pengguna', 'Omzet & laba operasional', 'Skenario & titik impas', 'Catatan lokasi / pesaing'] },
    { x: 7.04, color: C.blue, title: 'BAGIKAN', items: ['Pratinjau laporan', 'Unduh PDF A4 / cetak', 'Poster / spanduk', 'Ekspor PNG & PDF vektor'] },
    { x: 10.17, color: C.gold, title: 'UJI', items: ['Agent registry MVP', 'Workflow & review', 'Kantor virtual 3D', 'Simulasi diberi label'] },
  ];
  for (const col of cols) {
    box(slide, col.x, 2.4, 2.38, 0.14, col.color);
    addText(slide, col.title, col.x, 2.7, 2.4, 0.28, { fontSize: 10, bold: true, color: col.color, charSpacing: 1.15 });
    col.items.forEach((item, i) => {
      const y = 3.22 + i * 0.68;
      dot(slide, col.x + 0.02, y + 0.1, 0.08, col.color);
      addText(slide, item, col.x + 0.2, y, 2.16, 0.42, { fontSize: 11.2, color: C.text, valign: 'top' });
    });
  }
  line(slide, 3.49, 2.72, 3.49, 5.95);
  line(slide, 6.62, 2.72, 6.62, 5.95);
  line(slide, 9.75, 2.72, 9.75, 5.95);
  box(slide, 0.78, 6.17, 11.78, 0.43, C.yellow);
  addText(slide, 'Laporan PPT belum menjadi fitur ekspor di aplikasi; deck ini merupakan laporan progres proyek.', 1.02, 6.25, 11.2, 0.2, { fontSize: 10, bold: true, color: C.ink, align: 'center' });
  pushTransition(slide, 'r');
}

// 07 — Status snapshot
{
  const slide = pptx.addSlide(); addPage(slide, 7, 'Progres implementasi');
  heading(slide, '06 / Snapshot progres', '17 dari 31 entri status tercatat terimplementasi penuh', 'Sumber: katalog status fitur di kode. “Parsial” mencakup integrasi yang belum live maupun modul simulasi/demo.');
  const barX = 0.82, barY = 2.45, barW = 11.65, barH = 0.58;
  box(slide, barX, barY, barW * 17 / 31, barH, C.forest);
  box(slide, barX + barW * 17 / 31, barY, barW * 10 / 31, barH, C.gold);
  box(slide, barX + barW * 27 / 31, barY, barW * 4 / 31, barH, C.coral);
  addText(slide, '55%', barX + 0.12, barY + 0.13, 1.05, 0.24, { fontSize: 12, bold: true, color: C.white });
  const stats = [
    { x: 0.82, n: '17', label: 'Terimplementasi', detail: '55% katalog status', color: C.forest },
    { x: 4.92, n: '10', label: 'Parsial / simulasi', detail: '32% katalog status', color: C.gold },
    { x: 9.02, n: '4', label: 'Belum diimplementasikan', detail: '13% katalog status', color: C.coral },
  ];
  stats.forEach((s) => {
    box(slide, s.x, 3.43, 3.52, 1.12, C.cream);
    addText(slide, s.n, s.x + 0.2, 3.58, 0.72, 0.63, { fontFace: FONT_HEAD, fontSize: 36, bold: true, color: s.color });
    addText(slide, s.label, s.x + 1.0, 3.61, 2.27, 0.3, { fontSize: 13, bold: true, color: C.ink });
    addText(slide, s.detail, s.x + 1.0, 4.0, 2.2, 0.22, { fontSize: 10, color: C.muted });
  });
  addText(slide, 'Belum ada persentase progres berbasis jam kerja atau target proyek yang terdokumentasi. Rasio ini hanya menghitung entri status, bukan ukuran mutu atau kesiapan produksi.', 0.85, 5.05, 11.4, 0.55, { fontSize: 11, color: C.muted, valign: 'top' });
  addText(slide, 'TERMASUK DALAM 4 YANG BELUM ADA', 0.85, 5.92, 3.65, 0.22, { fontSize: 9, bold: true, color: C.coral, charSpacing: 0.8 });
  addText(slide, 'Ekspor PPT di aplikasi  /  Login akun  /  PostgreSQL  /  Job processing durable', 4.1, 5.86, 7.9, 0.38, { fontSize: 11, bold: true, color: C.ink });
  pushTransition(slide, 'l');
}

// 08 — Deep progress
{
  const slide = pptx.addSlide(); addPage(slide, 8, 'Hasil yang sudah tersedia');
  heading(slide, '07 / Progres nyata', 'Bagian yang paling dekat dengan kebutuhan pengguna sudah berjalan', 'Analisis tersimpan dan dapat dilengkapi tanpa membuat laporan seolah-olah tahu data yang belum diberikan.');
  const groups = [
    { y: 2.28, n: 'A', title: 'Analisis & riwayat', body: 'SQLite lokal; profil usaha, hasil, ide pilihan, versi rencana, revisi, audit, backup, dan pemulihan.', tag: 'TERIMPLEMENTASI', color: C.forest },
    { y: 3.28, n: 'B', title: 'Keputusan finansial', body: 'Input biaya/harga oleh pengguna; skenario, titik impas, dan laba operasional deterministik.', tag: 'TANPA AI', color: C.coral },
    { y: 4.28, n: 'C', title: 'Laporan & promosi', body: 'Pratinjau, PDF A4, cetak, poster/spanduk, PNG dan PDF vektor.', tag: 'TAHAP 11', color: C.blue },
    { y: 5.28, n: 'D', title: 'Fondasi agent/workflow', body: 'Registry, schema, orkestrasi, batas waktu, review manusia dan simulasi mock.', tag: 'MVP DEMO', color: C.gold },
  ];
  for (const g of groups) {
    dot(slide, 0.9, g.y + 0.06, 0.46, g.color);
    addText(slide, g.n, 0.9, g.y + 0.17, 0.46, 0.15, { fontSize: 10, bold: true, color: C.white, align: 'center' });
    addText(slide, g.title, 1.62, g.y, 2.6, 0.32, { fontFace: FONT_HEAD, fontSize: 16, bold: true, color: C.ink });
    addText(slide, g.body, 4.2, g.y, 5.95, 0.58, { fontSize: 11.5, color: C.muted, valign: 'top' });
    label(slide, g.tag, 10.55, g.y + 0.06, { w: 1.8, fill: g.color, color: C.white, h: 0.31 });
    if (g.n !== 'D') line(slide, 1.62, g.y + 0.78, 12.35, g.y + 0.78);
  }
  pushTransition(slide, 'r');
}

// 09 — AI boundary
{
  const slide = pptx.addSlide(); addPage(slide, 9, 'Batas AI');
  heading(slide, '08 / Kejujuran kemampuan', 'Integrasi tersedia. Pembuktian kualitas AI belum.', 'Satu garis batas penting: sistem siap mengelola izin dan hasil, tetapi belum ada bukti rekomendasi live yang telah dievaluasi.');
  box(slide, 0.8, 2.32, 3.4, 3.44, C.forest);
  addText(slide, 'DEFAULT', 1.12, 2.68, 1.3, 0.25, { fontSize: 10, bold: true, color: C.gold, charSpacing: 1 });
  addText(slide, 'MOCK', 1.08, 3.18, 2.65, 0.83, { fontFace: FONT_HEAD, fontSize: 49, bold: true, color: C.white });
  addText(slide, 'Simulasi deterministik untuk uji alur. Bukan saran usaha personal.', 1.12, 4.26, 2.65, 0.78, { fontSize: 13, color: 'D9E4DB', valign: 'top' });
  const limits = [
    ['Opt-in', 'OpenAI, Gemini, dan Copilot tersedia untuk analisis/rencana dengan persetujuan dan konfigurasi.'],
    ['Belum live-verified', 'Tes provider memakai respons tiruan; Copilot pernah dicek metadata-only tanpa mengirim prompt.'],
    ['Bukan riset pasar', 'Tidak melakukan browsing, wawancara pelanggan, pengecekan harga, atau validasi lokasi otomatis.'],
    ['Bukan jaminan', 'Hasil tetap hipotesis. Pengguna harus meninjau, memeriksa asumsi, dan memvalidasi di lapangan.'],
  ];
  limits.forEach((item, i) => {
    const y = 2.37 + i * 0.88;
    addText(slide, item[0].toUpperCase(), 4.72, y, 1.62, 0.23, { fontSize: 9, bold: true, color: i === 1 ? C.coral : C.forest2, charSpacing: 0.5 });
    addText(slide, item[1], 6.35, y - 0.02, 5.65, 0.58, { fontSize: 11.5, color: C.text, valign: 'top' });
    if (i < 3) line(slide, 4.72, y + 0.68, 12.05, y + 0.68);
  });
  box(slide, 4.72, 6.02, 7.46, 0.46, C.rose);
  addText(slide, 'Jangan memakai MOCK sebagai bukti bahwa peluang usaha sudah layak.', 4.94, 6.13, 6.98, 0.21, { fontSize: 10, bold: true, color: C.ink });
  pushTransition(slide, 'l');
}

// 10 — Architecture / readiness
{
  const slide = pptx.addSlide(); addPage(slide, 10, 'Kesiapan produk');
  heading(slide, '09 / Kesiapan & batas', 'Siap untuk uji lokal terkontrol; belum siap disebut layanan produksi', 'Keputusan teknis saat ini sengaja membatasi paparan data, eksekusi, dan klaim fitur.');
  const left = [
    ['SUDAH', 'SQLite lokal untuk analisis dan backup/pemulihan.'],
    ['SUDAH', 'API tervalidasi, batas ukuran/rate, dan review manusia.'],
    ['SUDAH', 'PDF dan kalkulasi yang tidak memanggil AI.'],
  ];
  const right = [
    ['BELUM', 'Login akun dan membership workspace produksi.'],
    ['BELUM', 'Database PostgreSQL dan job queue durable.'],
    ['BELUM', 'Uji perangkat fisik/lintas browser menyeluruh.'],
  ];
  box(slide, 0.82, 2.35, 5.64, 3.42, C.pale);
  box(slide, 6.87, 2.35, 5.64, 3.42, C.rose);
  addText(slide, 'FONDASI PROTOTIPE', 1.15, 2.66, 4.7, 0.29, { fontSize: 10, bold: true, color: C.forest, charSpacing: 0.9 });
  addText(slide, 'Kesenjangan menuju rilis', 7.2, 2.66, 4.7, 0.29, { fontSize: 10, bold: true, color: C.coral, charSpacing: 0.9 });
  left.forEach((r, i) => {
    const y = 3.2 + i * 0.77;
    label(slide, r[0], 1.15, y, { w: 0.82, fill: C.forest, color: C.white, h: 0.25, fontSize: 8 });
    addText(slide, r[1], 2.14, y - 0.04, 3.95, 0.48, { fontSize: 11.5, color: C.ink, valign: 'top' });
  });
  right.forEach((r, i) => {
    const y = 3.2 + i * 0.77;
    label(slide, r[0], 7.2, y, { w: 0.82, fill: C.coral, color: C.white, h: 0.25, fontSize: 8 });
    addText(slide, r[1], 8.19, y - 0.04, 3.95, 0.48, { fontSize: 11.5, color: C.ink, valign: 'top' });
  });
  addText(slide, 'Analisis memakai storage lokal satu pengguna. Task dan workflow masih demo dalam memori sesi; belum ada autentikasi akun.', 0.88, 6.12, 11.5, 0.44, { fontSize: 11, bold: true, color: C.muted, align: 'center' });
  pushTransition(slide, 'r');
}

// 11 — Timeline and dates
{
  const slide = pptx.addSlide(); addPage(slide, 11, 'Tanggal & milestone');
  heading(slide, '10 / Catatan bertanggal', 'Jejak progres yang bisa dibuktikan dari dokumentasi', 'Tanggal di bawah adalah tanggal audit atau pembaruan yang memang tertulis; tanggal mulai proyek tidak tercatat di sumber yang diperiksa.');
  line(slide, 1.23, 3.2, 12.05, 3.2, C.gold, 2.3);
  const milestones = [
    { x: 1.02, date: '16 OKT 2026', title: 'Audit & arah', body: 'Audit Tahap 0–3 terdokumentasi. Keputusan: sempurnakan demo; database dan login ditunda.', color: C.forest },
    { x: 4.94, date: '17 OKT 2026', title: 'Integrasi AI', body: 'Dokumentasi OpenAI mencatat integrasi dan verifikasi teknis; provider live belum diuji.', color: C.coral },
    { x: 8.86, date: '20 OKT 2026', title: 'Laporan ini', body: 'Snapshot progres disusun. README menyatakan Tahap 11 selesai; tanggal penyelesaiannya tidak dicatat.', color: C.blue },
  ];
  for (const m of milestones) {
    dot(slide, m.x + 0.08, 2.93, 0.54, m.color);
    addText(slide, '•', m.x + 0.15, 3.01, 0.38, 0.28, { fontSize: 22, bold: true, color: C.white, align: 'center' });
    addText(slide, m.date, m.x, 3.76, 3.1, 0.26, { fontSize: 10, bold: true, color: m.color, charSpacing: 0.8 });
    addText(slide, m.title, m.x, 4.16, 3.18, 0.44, { fontFace: FONT_HEAD, fontSize: 19, bold: true, color: C.ink });
    addText(slide, m.body, m.x, 4.78, 3.2, 0.9, { fontSize: 11.5, color: C.muted, valign: 'top' });
  }
  box(slide, 0.82, 6.03, 11.73, 0.46, C.yellow);
  addText(slide, 'Tahap 11 = fitur laporan bisnis/PDF/cetak, bukan bukti bahwa semua risiko produksi telah ditutup.', 1.06, 6.15, 11.2, 0.21, { fontSize: 10, bold: true, color: C.ink, align: 'center' });
  pushTransition(slide, 'l');
}

// 12 — Verification and risks
{
  const slide = pptx.addSlide(); addPage(slide, 12, 'Validasi & risiko');
  heading(slide, '11 / Apa yang perlu diuji berikutnya', 'Risiko terbesar sekarang ada pada bukti penggunaan, bukan banyaknya fitur', 'Status “terimplementasi” berarti berfungsi dan terverifikasi dalam lingkup yang tercatat, bukan lolos semua kondisi lapangan.');
  const risks = [
    { n: '01', title: 'Kecocokan rekomendasi', risk: 'Belum ada evaluasi live dan umpan balik pengguna sasaran.', next: 'Uji dengan data non-sensitif dan tinjau hasil bersama calon pengguna.' },
    { n: '02', title: 'Kelayakan pasar', risk: 'Belum ada riset pelanggan, lokasi, atau harga otomatis.', next: 'Validasi hipotesis lewat observasi dan percakapan pelanggan.' },
    { n: '03', title: 'Keamanan & daya tahan', risk: 'Belum ada login, multi-user, atau job durable.', next: 'Rancang identitas, akses, retensi data, recovery, dan deployment.' },
    { n: '04', title: 'Cakupan perangkat', risk: 'Uji browser/perangkat fisik masih terbatas.', next: 'Uji ponsel, browser target, aksesibilitas, dan performa nyata.' },
  ];
  risks.forEach((r, i) => {
    const y = 2.35 + i * 0.9;
    addText(slide, r.n, 0.9, y, 0.54, 0.34, { fontFace: FONT_HEAD, fontSize: 19, bold: true, color: C.coral });
    addText(slide, r.title, 1.62, y, 2.5, 0.34, { fontSize: 13, bold: true, color: C.ink });
    addText(slide, r.risk, 4.18, y - 0.02, 3.72, 0.56, { fontSize: 11, color: C.muted, valign: 'top' });
    addText(slide, r.next, 8.14, y - 0.02, 4.1, 0.56, { fontSize: 11, color: C.forest2, valign: 'top' });
    if (i < 3) line(slide, 0.9, y + 0.68, 12.28, y + 0.68);
  });
  addText(slide, 'Saran validasi tidak menggantikan bukti; catat siapa yang diuji, kapan, apa temuannya, dan keputusan yang berubah.', 0.9, 6.18, 11.3, 0.36, { fontSize: 10, italic: true, color: C.muted });
  pushTransition(slide, 'r');
}

// 13 — Roadmap
{
  const slide = pptx.addSlide(); addPage(slide, 13, 'Prioritas lanjutan');
  heading(slide, '12 / Arah pengembangan', 'Urutan paling masuk akal: buktikan manfaat, lalu naikkan kesiapan', 'Roadmap berikut adalah rekomendasi, bukan pekerjaan yang sudah dijadwalkan atau disetujui.');
  const roadmap = [
    { x: 0.82, no: 'NEXT 01', title: 'Uji terkontrol', body: 'Jalankan provider nyata hanya dengan persetujuan; ukur relevansi, kualitas, biaya, dan kegagalan.', color: C.coral, bg: C.rose },
    { x: 3.8, no: 'NEXT 02', title: 'Validasi pengguna', body: 'Uji tugas nyata bersama calon pengusaha/UMKM; cari bagian yang membantu atau menyesatkan.', color: C.forest, bg: C.pale },
    { x: 6.78, no: 'NEXT 03', title: 'Siapkan produksi', body: 'Rancang autentikasi, otorisasi, PostgreSQL, queue durable, retensi, dan observabilitas.', color: C.blue, bg: 'E3ECEE' },
    { x: 9.76, no: 'NEXT 04', title: 'Rilis terbatas', body: 'Mulai dari cohort kecil; siapkan dukungan, pemantauan, dan prosedur insiden.', color: C.gold, bg: C.yellow },
  ];
  roadmap.forEach((r, i) => {
    box(slide, r.x, 2.49, 2.54, 3.42, r.bg);
    addText(slide, r.no, r.x + 0.2, 2.77, 1.9, 0.23, { fontSize: 9, bold: true, color: r.color, charSpacing: 0.75 });
    addText(slide, r.title, r.x + 0.2, 3.24, 2.16, 0.63, { fontFace: FONT_HEAD, fontSize: 18, bold: true, color: C.ink, valign: 'top' });
    addText(slide, r.body, r.x + 0.2, 4.08, 2.12, 1.27, { fontSize: 11, color: C.muted, valign: 'top' });
    if (i < roadmap.length - 1) addText(slide, '›', r.x + 2.61, 3.69, 0.3, 0.4, { fontFace: FONT_HEAD, fontSize: 25, bold: true, color: C.coral, align: 'center' });
  });
  addText(slide, 'Gerbang keputusan pertama: apakah pengguna sasaran merasa keputusan mereka menjadi lebih jelas setelah memakai produk?', 0.95, 6.18, 11.45, 0.35, { fontSize: 11, bold: true, color: C.ink, align: 'center' });
  pushTransition(slide, 'l');
}

// 14 — Closing
{
  const slide = pptx.addSlide(); addPage(slide, 14, 'Penutup', true);
  heading(slide, '13 / Penutup', 'Rintis AI bukan mesin kepastian.', 'Ia dirancang sebagai ruang untuk melihat pilihan, memahami asumsi, dan menguji langkah kecil.', { dark: true, titleSize: 34, accent: C.gold });
  line(slide, 0.82, 2.33, 2.25, 2.33, C.coral, 3);
  addText(slide, 'Keputusan usaha tetap milik manusia.\nBukti lapangan tetap lebih penting\ndaripada jawaban yang terdengar yakin.', 0.82, 2.78, 7.2, 1.72, { fontFace: FONT_HEAD, fontSize: 25, bold: true, color: C.white, valign: 'top' });
  box(slide, 8.72, 2.48, 3.7, 2.65, C.cream);
  addText(slide, 'TERIMA KASIH', 9.08, 2.95, 2.98, 0.3, { fontSize: 11, bold: true, color: C.coral, charSpacing: 1.2, align: 'center' });
  addText(slide, 'Alamsyah\nSahlan', 9.04, 3.49, 3.05, 1.05, { fontFace: FONT_HEAD, fontSize: 28, bold: true, color: C.forest, align: 'center' });
  addText(slide, 'RINTIS AI', 0.85, 5.52, 3.7, 0.32, { fontSize: 13, bold: true, color: C.gold, charSpacing: 1.25 });
  addText(slide, 'Temukan peluang. Rintis dengan arah.', 0.85, 5.93, 6.4, 0.33, { fontSize: 13, color: 'D7E2D9' });
  pushTransition(slide, 'r');
}

async function main() {
  const outDir = path.resolve('deliverables');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'Laporan-Progres-Rintis-AI-Alamsyah-Sahlan-20-Oktober-2026.pptx');
  await pptx.writeFile({ fileName: outPath, compression: true });

  const archive = await JSZip.loadAsync(fs.readFileSync(outPath));
  const slidePaths = Object.keys(archive.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  for (const slidePath of slidePaths) {
    const slideNo = Number(slidePath.match(/slide(\d+)\.xml$/)[1]);
    const slide = pptx._slides[slideNo - 1];
    const direction = slide?._rintisDirection || (slideNo % 2 ? 'l' : 'r');
    const xml = await archive.file(slidePath).async('string');
    const transition = `<p:transition spd="med" advClick="1"><p:push dir="${direction}"/></p:transition>`;
    const updated = xml.replace('<p:clrMapOvr', `${transition}<p:clrMapOvr`);
    if (updated === xml) throw new Error(`Tidak dapat menambahkan transisi pada ${slidePath}`);
    archive.file(slidePath, updated);
  }
  const bytes = await archive.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 7 } });
  fs.writeFileSync(outPath, bytes);

  const check = await JSZip.loadAsync(fs.readFileSync(outPath));
  const finalSlides = Object.keys(check.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  let transitionCount = 0;
  for (const slidePath of finalSlides) {
    const xml = await check.file(slidePath).async('string');
    if (xml.includes('<p:transition spd="med" advClick="1"><p:push')) transitionCount += 1;
  }
  if (finalSlides.length !== 14 || transitionCount !== 14) {
    throw new Error(`Validasi gagal: ${finalSlides.length} slide, ${transitionCount} transisi.`);
  }
  console.log(`PPTX siap: ${outPath}`);
  console.log(`${finalSlides.length} slide; ${transitionCount} transisi push bergantian.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
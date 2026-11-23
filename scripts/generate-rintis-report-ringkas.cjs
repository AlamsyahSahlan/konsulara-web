const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');

const root = path.resolve(__dirname, '..');
const outputPath = path.join(root, 'Laporan-Progres-Rintis-AI-Alamsyah-Sahlan-MOCK-Copilot-10-Slide.pptx');
const logoPath = path.join(root, 'public', 'brand-mark.png');
const screenshotPath = path.join(__dirname, 'assets', 'rintis-analisis.png');
const width = 13.333;
const height = 7.5;
const pptx = new pptxgen();
pptx.defineLayout({ name: 'RINTIS_WIDE', width, height });
pptx.layout = 'RINTIS_WIDE';
pptx.author = 'Alamsyah Sahlan';
pptx.company = 'Rintis AI';
pptx.subject = 'Alasan pemilihan ide, manfaat, cara kerja, progres, dan rencana pengujian';
pptx.title = 'Rintis AI | MOCK dan Copilot SDK - 10 Slide';
pptx.lang = 'id-ID';
pptx.theme = { headFontFace: 'Aptos', bodyFontFace: 'Aptos', lang: 'id-ID' };

const C = {
  forest: '123D36',
  green: '24594C',
  paper: 'F5F6F1',
  white: 'FFFFFF',
  ink: '193B33',
  muted: '52665D',
  line: 'D8E1D8',
  sage: 'E2EBE1',
  gold: 'E2BE68',
  sand: 'F2E8CE',
  light: 'DCE8DD',
};
const shapes = [];
const textBoxes = [];
const slides = [];

function text(slide, value, x, y, w, h, options = {}) {
  const box = { slide: slides.length, value, x, y, w, h };
  textBoxes.push(box);
  shapes.push(box);
  slide.addText(value, {
    x, y, w, h,
    fontFace: 'Aptos', fontSize: 18, color: C.ink,
    margin: 0, valign: 'top', breakLine: false,
    paraSpaceAfter: 0, paraSpaceBefore: 0, lineSpacingMultiple: 1.08,
    charSpacing: 0,
    objectName: `Slide ${slides.length} - ${value.replaceAll('\n', ' ').slice(0, 55)}`,
    ...options,
  });
}

function rect(slide, x, y, w, h, fill, options = {}) {
  shapes.push({ slide: slides.length, value: 'Panel', x, y, w, h });
  slide.addShape(pptx.ShapeType.rect, {
    x, y, w, h,
    line: { color: fill, transparency: 100 },
    fill: { color: fill },
    ...options,
  });
}

function line(slide, x, y, w, color = C.line, thickness = 1) {
  shapes.push({ slide: slides.length, value: 'Garis', x, y, w, h: 0 });
  slide.addShape(pptx.ShapeType.line, {
    x, y, w, h: 0, line: { color, width: thickness },
  });
}

function circle(slide, x, y, d, color) {
  shapes.push({ slide: slides.length, value: 'Lingkaran', x, y, w: d, h: d });
  slide.addShape(pptx.ShapeType.ellipse, {
    x, y, w: d, h: d,
    line: { color, transparency: 100 }, fill: { color },
  });
}

function image(slide, file, x, y, w, h, altText) {
  shapes.push({ slide: slides.length, value: altText, x, y, w, h });
  slide.addImage({ path: file, x, y, w, h, altText });
}

function newSlide(section, dark = false) {
  const slide = pptx.addSlide();
  slides.push(slide);
  slide.background = { color: dark ? C.forest : C.paper };
  text(slide, `RINTIS AI  /  ${section.toUpperCase()}`, 0.68, 0.43, 11.2, 0.22, {
    fontSize: 10, bold: true, charSpacing: 1.4, color: dark ? C.gold : C.muted,
  });
  line(slide, 0.68, 6.99, 11.97, dark ? C.green : C.line, 0.7);
  text(slide, 'ALAMSYAH SAHLAN  /  20 OKTOBER 2026', 0.69, 7.14, 10.4, 0.18, {
    fontSize: 9, color: dark ? C.light : C.muted, charSpacing: 0.5,
  });
  text(slide, `${String(slides.length).padStart(2, '0')} / 10`, 11.83, 7.1, 0.81, 0.25, {
    fontSize: 11, bold: true, color: dark ? C.gold : C.forest, align: 'right',
  });
  return slide;
}

function heading(slide, title, subtitle, options = {}) {
  text(slide, title, 0.67, 0.94, 11.98, 0.65, {
    fontSize: 32, bold: true, color: options.dark ? C.white : C.forest,
  });
  if (subtitle) text(slide, subtitle, 0.7, 1.79, 11.84, 0.67, {
    fontSize: 21, color: options.dark ? C.light : C.muted,
  });
}

function note(slide, value, sources) {
  slide.addNotes(`${value}\n\nSumber proyek:\n${sources.join('\n')}\n\nSnapshot: 20 Oktober 2026. Tidak ada uji AI nyata atau survei pengguna baru untuk membuat presentasi ini.`);
}

function featureCounts() {
  const source = fs.readFileSync(path.join(root, 'src', 'features', 'status', 'feature-status.ts'), 'utf8');
  const statuses = [...source.matchAll(/status:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.ok(statuses.length > 0, 'Katalog status fitur tidak terbaca.');
  const counts = { implemented: 0, partial: 0, not_implemented: 0 };
  for (const status of statuses) {
    assert.ok(Object.hasOwn(counts, status), `Status fitur tidak dikenal: ${status}`);
    counts[status] += 1;
  }
  return { ...counts, total: statuses.length };
}

function validateLayout() {
  assert.equal(slides.length, 10, 'Presentasi harus tepat 10 slide.');
  for (const box of shapes) {
    assert.ok([box.x, box.y, box.w, box.h].every(Number.isFinite), `Koordinat tidak valid: ${box.value}`);
    assert.ok(box.x >= 0 && box.y >= 0 && box.w >= 0 && box.h >= 0
      && box.x + box.w <= width + 0.001 && box.y + box.h <= height + 0.001,
    `Objek di luar slide ${box.slide}: ${box.value}`);
  }
  for (let a = 0; a < textBoxes.length; a += 1) {
    for (let b = a + 1; b < textBoxes.length; b += 1) {
      const first = textBoxes[a];
      const second = textBoxes[b];
      if (first.slide !== second.slide) continue;
      const overlapX = Math.min(first.x + first.w, second.x + second.w) - Math.max(first.x, second.x);
      const overlapY = Math.min(first.y + first.h, second.y + second.h) - Math.max(first.y, second.y);
      assert.ok(overlapX <= 0.01 || overlapY <= 0.01,
        `Kotak teks bertumpuk di slide ${first.slide}: "${first.value}" / "${second.value}"`);
    }
  }
}

function coverSlide() {
  const slide = newSlide('Laporan progres produk', true);
  image(slide, logoPath, 11.84, 0.37, 0.58, 0.58, 'Logo Rintis AI');
  text(slide, 'DARI IDE KE LANGKAH AWAL', 0.72, 1.54, 6.7, 0.25, {
    fontSize: 12, bold: true, color: C.gold, charSpacing: 1.2,
  });
  text(slide, 'RINTIS AI', 0.66, 2.07, 6.5, 1.1, {
    fontSize: 62, bold: true, color: C.white, charSpacing: -1,
  });
  text(slide, 'Rintis dengan arah.', 0.7, 3.19, 6.45, 0.73, {
    fontSize: 36, color: C.white,
  });
  text(slide, 'Pendamping untuk menimbang ide,\nbiaya, dan risiko sebelum\nmemulai atau mengembangkan usaha.', 0.74, 4.34, 6.15, 1.18, {
    fontSize: 21, color: C.light,
  });
  text(slide, 'Disusun oleh Alamsyah Sahlan', 0.74, 6.25, 6.1, 0.34, {
    fontSize: 16, bold: true, color: C.white,
  });

  circle(slide, 8.35, 1.36, 3.75, C.green);
  const steps = [
    { x: 7.87, y: 1.84, w: 4.4, title: 'Ide usaha', detail: 'Apa yang ingin dicoba?', fill: C.white, ink: C.forest },
    { x: 7.38, y: 3.41, w: 4.75, title: 'Alasan + biaya', detail: 'Apa yang perlu dipertimbangkan?', fill: C.sage, ink: C.forest },
    { x: 7.92, y: 4.98, w: 4.58, title: 'Rencana awal', detail: 'Apa langkah kecil berikutnya?', fill: C.gold, ink: C.forest },
  ];
  for (const [index, step] of steps.entries()) {
    rect(slide, step.x, step.y, step.w, 1.16, step.fill);
    circle(slide, step.x + 0.23, step.y + 0.27, 0.5, C.forest);
    text(slide, String(index + 1), step.x + 0.23, step.y + 0.33, 0.5, 0.34, {
      fontSize: 19, bold: true, color: C.white, align: 'center',
    });
    text(slide, step.title, step.x + 0.94, step.y + 0.23, step.w - 1.13, 0.42, {
      fontSize: 22, bold: true, color: step.ink,
    });
    text(slide, step.detail, step.x + 0.94, step.y + 0.72, step.w - 1.13, 0.26, {
      fontSize: 13, color: step.ink,
    });
  }
  text(slide, 'PROTOTIPE / MOCK + COPILOT SDK', 8.0, 6.44, 4.46, 0.22, {
    fontSize: 11, bold: true, color: C.gold, charSpacing: 1,
  });
  note(slide, 'Rintis AI adalah proyek pendamping perencanaan usaha. Presentasi menjelaskan alasan produk dipilih, sasaran pengguna, cara kerja, hasil, progres, batas kemampuan, dan langkah selanjutnya. Produk belum siap untuk produksi publik.', ['README.md', 'docs/spesifikasi-produk.md']);
}

function rationaleSlide() {
  const slide = newSlide('Alasan pemilihan ide');
  heading(slide, 'Mengapa ide ini dipilih?');
  text(slide, 'Karena mencari ide saja belum cukup untuk memulai usaha.\nRintis AI menghubungkan ide, biaya, risiko, dan langkah uji.', 0.7, 1.84, 11.9, 1.0, {
    fontSize: 27, bold: true, color: C.forest,
  });
  const reasons = [
    {
      title: 'Masalahnya dekat\ndengan langkah awal',
      body: 'Pemula perlu menilai ide\nsebelum mengeluarkan modal.',
      fill: C.white, ink: C.forest,
    },
    {
      title: 'Solusinya tidak\nberhenti pada ide',
      body: 'Pilihan usaha dilanjutkan ke rencana, rincian biaya, dan langkah uji.',
      fill: C.sage, ink: C.forest,
    },
    {
      title: 'AI relevan sebagai\npenyusun draf',
      body: 'AI menyusun alternatif dan draf, bukan mengambil keputusan usaha.',
      fill: C.forest, ink: C.white,
    },
  ];
  for (const [index, reason] of reasons.entries()) {
    const x = 0.68 + index * 4.07;
    rect(slide, x, 3.06, 3.83, 3.16, reason.fill);
    text(slide, `0${index + 1}`, x + 0.28, 3.34, 1.0, 0.36, {
      fontSize: 19, bold: true, color: index === 2 ? C.gold : C.green,
    });
    text(slide, reason.title, x + 0.28, 3.99, 3.28, 0.86, {
      fontSize: 23, bold: true, color: reason.ink,
    });
    text(slide, reason.body, x + 0.28, 5.0, 3.3, 1.02, {
      fontSize: 18, color: reason.ink,
    });
  }
  text(slide, 'Dasar pemilihan: tujuan proyek. Kebutuhan calon pengguna masih perlu diuji, bukan hasil survei.', 0.72, 6.54, 11.8, 0.27, {
    fontSize: 12, color: C.muted,
  });
  note(slide, 'Jawaban langsung: ide Rintis AI dipilih untuk menjembatani ide usaha dan tindakan awal. Tiga alasan pemilihannya adalah masalah penilaian ide yang ingin dibantu, manfaat berupa alur ide-rencana-biaya-uji yang dapat ditindaklanjuti, dan peran AI sebagai penyusun alternatif/draf. Ini merupakan rasional berdasarkan tujuan proyek, bukan klaim hasil wawancara, survei pasar, atau bukti bahwa produk lebih unggul dari pesaing.', ['docs/spesifikasi-produk.md, bagian Tujuan', 'README.md, deskripsi produk dan menu utama']);
}

function usersSlide() {
  const slide = newSlide('Pengguna dan manfaat');
  heading(slide, 'Siapa yang dibantu?', 'Dua sasaran utama, dengan kebutuhan yang berbeda.');
  const users = [
    {
      x: 0.68, fill: C.white, label: '01 / CALON PENGUSAHA',
      title: 'Menilai ide\nsebelum memulai.',
      body: 'Membandingkan pilihan sesuai modal dan minat, lalu menentukan percobaan pertama.',
      benefit: 'Arah awal yang lebih jelas.',
    },
    {
      x: 6.78, fill: C.sage, label: '02 / PEMILIK UMKM',
      title: 'Menilai langkah\nuntuk berkembang.',
      body: 'Menimbang ide pengembangan, merinci biaya, dan membandingkan skenario usaha.',
      benefit: 'Perbandingan biaya dan risiko.',
    },
  ];
  for (const user of users) {
    rect(slide, user.x, 2.69, 5.86, 3.74, user.fill);
    text(slide, user.label, user.x + 0.31, 3.0, 5.2, 0.23, {
      fontSize: 12, bold: true, color: C.green, charSpacing: 0.7,
    });
    text(slide, user.title, user.x + 0.31, 3.51, 5.2, 1.12, {
      fontSize: 30, bold: true,
    });
    text(slide, user.body, user.x + 0.31, 4.77, 5.18, 0.72, { fontSize: 18 });
    line(slide, user.x + 0.31, 5.66, 5.2, C.line);
    text(slide, 'MANFAAT YANG DITUJU', user.x + 0.31, 5.85, 5.1, 0.18, {
      fontSize: 10, bold: true, color: C.muted, charSpacing: 0.6,
    });
    text(slide, user.benefit, user.x + 0.31, 6.11, 5.2, 0.29, {
      fontSize: 17, bold: true,
    });
  }
  text(slide, 'Manfaat di atas adalah tujuan produk; hasil nyata perlu diuji bersama calon pengguna.', 0.73, 6.66, 11.8, 0.23, {
    fontSize: 12, color: C.muted,
  });
  note(slide, 'Calon pengusaha adalah sasaran untuk menilai pilihan sebelum memulai. Pemilik UMKM adalah sasaran untuk menilai langkah pengembangan. Pengembang/operator tidak ditampilkan sebagai penerima manfaat bisnis utama. Manfaat yang ditulis adalah manfaat yang dituju, bukan hasil uji pengguna yang sudah terjadi.', ['docs/spesifikasi-produk.md, bagian Pengguna', 'README.md']);
}

function workflowSlide() {
  const slide = newSlide('Cara kerja');
  heading(slide, 'Bagaimana cara kerjanya?', 'Satu alur dari kondisi pengguna sampai percobaan di lapangan.');
  const steps = [
    ['Isi profil', 'Tujuan, modal,\nlokasi, minat,\ndan kemampuan.'],
    ['Pilih ide', 'Bandingkan alasan,\nasumsi, dan risiko;\npilih satu ide.'],
    ['Susun\nrencana', 'Lengkapi biaya,\nperiksa risiko,\nsimpan laporan.'],
    ['Uji di\nlapangan', 'Periksa pelanggan,\nharga, dan biaya\nsebelum diperbesar.'],
  ];
  for (const [index, [title, body]] of steps.entries()) {
    const x = 0.68 + index * 3.08;
    const dark = index === 3;
    rect(slide, x, 2.85, 2.72, 2.99, dark ? C.forest : C.white);
    circle(slide, x + 0.24, 3.13, 0.46, dark ? C.gold : C.sage);
    text(slide, String(index + 1), x + 0.24, 3.19, 0.46, 0.32, {
      fontSize: 18, bold: true, align: 'center',
    });
    text(slide, title, x + 0.24, 3.85, 2.24, 0.86, {
      fontSize: 23, bold: true, color: dark ? C.white : C.forest,
    });
    text(slide, body, x + 0.24, 4.81, 2.24, 0.92, {
      fontSize: 17, color: dark ? C.light : C.muted,
    });
    if (index < 3) {
      slide.addShape(pptx.ShapeType.chevron, {
        x: x + 2.82, y: 4.03, w: 0.17, h: 0.27,
        fill: { color: C.green }, line: { color: C.green, transparency: 100 },
      });
    }
  }
  rect(slide, 0.68, 6.13, 11.96, 0.6, C.sand);
  text(slide, 'Aplikasi menyiapkan bahan keputusan. Pengguna memeriksa fakta dan menentukan tindakan.', 0.97, 6.3, 11.37, 0.31, {
    fontSize: 16, bold: true,
  });
  note(slide, 'Urutannya adalah mengisi konteks, membandingkan dan memilih ide, mengembangkan rencana serta rincian biaya, lalu menguji asumsi di lapangan. Tahap uji lapangan dilakukan pengguna, bukan otomatis oleh sistem. Analisis selesai berarti proses selesai, bukan usaha terbukti layak.', ['README.md, menu Analisis Bisnis/Riwayat/Laporan', 'docs/tahap-11-laporan-pdf.md']);
}

function outputsSlide() {
  const slide = newSlide('Hasil untuk pengguna');
  heading(slide, 'Apa hasil yang didapat?', 'Bukan hanya daftar ide, tetapi bahan untuk menilai dan menyiapkan usaha.');
  rect(slide, 0.92, 2.74, 4.15, 3.49, C.sage);
  rect(slide, 0.69, 2.56, 4.15, 3.49, C.white);
  rect(slide, 0.69, 2.56, 4.15, 0.08, C.green);
  text(slide, 'RENCANA AWAL USAHA', 1.0, 2.93, 3.52, 0.22, {
    fontSize: 11, bold: true, color: C.green, charSpacing: 0.7,
  });
  text(slide, 'Ide terpilih\n& alasan pemilihannya', 0.99, 3.42, 3.57, 0.91, {
    fontSize: 23, bold: true,
  });
  const documentRows = ['Profil dan peluang', 'Biaya dan skenario', 'Langkah validasi'];
  for (const [index, value] of documentRows.entries()) {
    const y = 4.53 + index * 0.42;
    rect(slide, 1.02, y + 0.045, 0.085, 0.16, C.gold);
    text(slide, value, 1.26, y, 3.0, 0.31, { fontSize: 17, color: C.muted });
  }
  text(slide, 'PDF', 3.72, 5.78, 0.75, 0.22, {
    fontSize: 12, bold: true, color: C.green, align: 'right',
  });
  text(slide, 'Ilustrasi isi laporan, bukan hasil analisis.', 0.87, 6.43, 4.3, 0.24, {
    fontSize: 11, color: C.muted,
  });

  const outputs = [
    ['Alternatif ide dan alasan', 'Pilihan usaha, asumsi, risiko, dan draf rencana.'],
    ['Perhitungan dari data pengguna', 'Biaya, omzet, skenario penjualan, dan titik impas.'],
    ['Dokumen untuk ditinjau ulang', 'Laporan PDF; poster dan spanduk dari template.'],
  ];
  for (const [index, [title, body]] of outputs.entries()) {
    const y = 2.69 + index * 1.26;
    text(slide, title, 5.72, y, 6.74, 0.43, { fontSize: 23, bold: true });
    text(slide, body, 5.73, y + 0.54, 6.72, 0.57, { fontSize: 18, color: C.muted });
    if (index < 2) line(slide, 5.74, y + 1.12, 6.69);
  }
  text(slide, 'MOCK berisi template uji, bukan rekomendasi personal. Desain promosi memakai ilustrasi bawaan, bukan AI gambar.', 5.74, 6.5, 6.65, 0.43, {
    fontSize: 11, color: C.muted,
  });
  note(slide, 'Keluaran dipisahkan menjadi alternatif/draf, perhitungan deterministik dari isian pengguna, serta dokumen tersimpan dan materi promosi berbasis template. Gambar lembar laporan di slide adalah ilustrasi susunan, bukan tangkapan hasil pengguna. PDF dan desain promosi tidak memanggil provider AI. Mode MOCK tidak dipresentasikan sebagai analisis personal.', ['docs/tahap-11-laporan-pdf.md', 'docs/desain-promosi.md', 'README.md']);
}

function financeSlide() {
  const slide = newSlide('Contoh perhitungan');
  heading(slide, 'Bagaimana biaya dan laba dihitung?', 'Dari angka yang diisi pengguna, bukan ramalan AI.');
  const example = { produced: 20, unitCost: 8000, otherCosts: 40000, price: 15000, sold: 15 };
  const cost = example.produced * example.unitCost + example.otherCosts;
  const revenue = example.sold * example.price;
  const profit = revenue - cost;
  const breakEven = Math.ceil(cost / example.price);
  assert.deepEqual({ cost, revenue, profit, breakEven }, {
    cost: 200000, revenue: 225000, profit: 25000, breakEven: 14,
  });
  const rupiah = (value) => `Rp${value.toLocaleString('id-ID')}`;

  rect(slide, 0.68, 2.66, 4.1, 3.63, C.white);
  text(slide, 'CONTOH ILUSTRATIF / PER HARI', 0.97, 2.99, 3.53, 0.22, {
    fontSize: 11, bold: true, color: C.green,
  });
  const inputs = [
    ['Produksi', `${example.produced} porsi`],
    ['Biaya / porsi', rupiah(example.unitCost)],
    ['Harga jual / porsi', rupiah(example.price)],
    ['Biaya lain / hari', rupiah(example.otherCosts)],
  ];
  for (const [index, [label, value]] of inputs.entries()) {
    const y = 3.56 + index * 0.55;
    text(slide, label, 0.98, y + 0.035, 1.79, 0.29, { fontSize: 14, color: C.muted });
    text(slide, value, 2.9, y, 1.55, 0.38, { fontSize: 19, bold: true, align: 'right' });
    if (index < 3) line(slide, 0.98, y + 0.43, 3.47);
  }
  text(slide, 'Produksi tetap, meski tidak semua laku.', 0.98, 5.83, 3.5, 0.25, {
    fontSize: 12, color: C.muted,
  });

  rect(slide, 5.04, 2.66, 7.61, 3.63, C.forest);
  text(slide, `TARGET: ${example.sold} PORSI TERJUAL`, 5.42, 3.0, 6.78, 0.24, {
    fontSize: 12, bold: true, color: C.gold, charSpacing: 0.6,
  });
  text(slide, rupiah(profit), 5.37, 3.43, 6.7, 1.03, {
    fontSize: 56, bold: true, color: C.white,
  });
  text(slide, 'laba operasional per hari', 5.42, 4.51, 6.66, 0.32, {
    fontSize: 19, color: C.light,
  });
  line(slide, 5.43, 5.03, 6.77, C.green);
  text(slide, `Omzet ${rupiah(revenue)}`, 5.43, 5.23, 3.25, 0.34, {
    fontSize: 18, color: C.white,
  });
  text(slide, `Biaya ${rupiah(cost)}`, 8.98, 5.23, 3.24, 0.34, {
    fontSize: 18, color: C.white, align: 'right',
  });
  text(slide, `Impas mulai ${breakEven} porsi terjual / hari`, 5.43, 5.86, 6.72, 0.33, {
    fontSize: 18, bold: true, color: C.gold,
  });
  text(slide, 'Biaya = 20 x Rp8.000 + Rp40.000, termasuk biaya porsi yang tidak terjual. Bukan laba bersih.', 0.74, 6.55, 11.79, 0.28, {
    fontSize: 13, color: C.muted,
  });
  note(slide, 'Seluruh angka adalah contoh ilustratif, bukan data pengguna atau hasil bisnis. Produksi tetap 20 porsi dengan biaya Rp8.000 per porsi, biaya lain Rp40.000 per hari, harga Rp15.000, dan penjualan 15 porsi. Omzet Rp225.000 dikurangi seluruh biaya produksi dan biaya lain Rp200.000 menghasilkan laba operasional Rp25.000. Lima porsi tidak terjual tetap menimbulkan biaya. Tidak ada biaya tambahan per porsi terjual pada contoh ini. Impas = pembulatan ke atas Rp200.000 / Rp15.000 = 14 porsi; bukan waktu balik modal. Pajak, cicilan, dan biaya tak tercatat tidak direkayasa. Rumus mempertahankan biaya seluruh unit yang diproduksi sesuai kalkulator aplikasi.', ['docs/tahap-11-laporan-pdf.md, Rumus dan batas perhitungan', 'src/features/analyses/finance-calculations.ts']);
}

function progressSlide(counts) {
  const slide = newSlide('Progres pengembangan');
  heading(slide, 'Sejauh mana progresnya?', 'Alur utama tersedia di prototipe lokal; belum siap untuk layanan publik.');
  const groups = [
    { value: counts.implemented, title: 'Terimplementasi', fill: C.sage, body: 'Riwayat & data lokal\nBiaya, laporan & PDF\nPromosi & backup' },
    { value: counts.partial, title: 'Parsial / demo', fill: C.white, body: 'Integrasi Copilot SDK\nKantor 3D & agent demo\nTask & workflow demo' },
    { value: counts.not_implemented, title: 'Belum tersedia', fill: C.sand, body: 'Login produksi & PostgreSQL\nJob tahan restart\nEkspor PPT dari aplikasi' },
  ];
  for (const [index, group] of groups.entries()) {
    const x = 0.68 + index * 4.07;
    rect(slide, x, 2.76, 3.83, 3.55, group.fill);
    text(slide, String(group.value).padStart(2, '0'), x + 0.31, 3.0, 3.12, 1.16, {
      fontSize: 64, bold: true, color: C.forest,
    });
    text(slide, group.title, x + 0.31, 4.28, 3.18, 0.47, {
      fontSize: 23, bold: true,
    });
    line(slide, x + 0.31, 4.96, 3.18, index === 1 ? C.line : 'C5D1C4');
    text(slide, group.body, x + 0.31, 5.2, 3.2, 0.95, {
      fontSize: 16, color: C.muted, lineSpacingMultiple: 1.22,
    });
  }
  text(slide, `Snapshot ${counts.total} entri katalog fitur. Jumlah ini bukan persentase kesiapan produksi atau bukti kelayakan bisnis.`, 0.74, 6.56, 11.8, 0.26, {
    fontSize: 12, color: C.muted,
  });
  note(slide, `Katalog status saat pembuatan berisi ${counts.implemented} entri implemented, ${counts.partial} partial, dan ${counts.not_implemented} not_implemented, total ${counts.total}. Ini klasifikasi katalog, bukan audit atau pengujian ulang seluruh aplikasi hari ini. Kualitas hasil provider AI nyata belum diverifikasi. Engine workflow ada, tetapi agent dan penyimpanan task/workflow masih demo. PPT ini dibuat oleh skrip laporan terpisah, bukan bukti bahwa aplikasi sudah memiliki fitur ekspor PPT.`, ['src/features/status/feature-status.ts', 'README.md', 'docs/spesifikasi-produk.md']);
}

function interfaceSlide() {
  const slide = newSlide('Bukti antarmuka');
  heading(slide, 'Seperti apa aplikasi saat ini?', 'Form analisis mengumpulkan konteks usaha sebelum proses dijalankan.');
  rect(slide, 0.68, 2.6, 8.32, 4.3, C.white);
  image(slide, screenshotPath, 0.8, 2.73, 8.08, 3.94, 'Form Analisis Bisnis Rintis AI dalam mode MOCK dengan data kosong');
  const annotations = [
    ['Profil usaha', 'Tujuan, modal,\ndan status bisnis.'],
    ['Dua mode', 'MOCK / Copilot SDK.\nTanpa API key.'],
    ['Menu terhubung', 'Akses riwayat,\nlaporan, dan promosi.'],
  ];
  for (const [index, [title, body]] of annotations.entries()) {
    const y = 2.83 + index * 1.24;
    text(slide, `0${index + 1}`, 9.37, y, 0.5, 0.29, {
      fontSize: 14, bold: true, color: C.green,
    });
    text(slide, title, 9.95, y - 0.025, 2.69, 0.37, {
      fontSize: 19, bold: true,
    });
    text(slide, body, 9.95, y + 0.47, 2.65, 0.63, {
      fontSize: 17, color: C.muted,
    });
  }
  text(slide, 'Tangkapan aplikasi lokal dengan data kosong. Tidak menjalankan AI nyata.', 0.89, 6.69, 7.99, 0.19, {
    fontSize: 10, color: C.muted,
  });
  note(slide, 'Gambar merupakan tangkapan antarmuka aplikasi, bukan mockup visual. Diambil pada instance lokal terpisah dengan database kosong dan mode MOCK, tanpa mengubah data pengguna atau memanggil provider. Bukti ini menunjukkan form dan navigasi yang tersedia, bukan membuktikan kualitas keluaran AI. Tiga penjelasan menunjuk konteks usaha, pilihan pemrosesan, serta navigasi ke riwayat/laporan/promosi.', ['src/app/analyses/page.tsx', 'scripts/assets/rintis-analisis.png', 'README.md, menu utama']);
}

function modesSlide() {
  const slide = newSlide('Mode pemrosesan', true);
  heading(slide, 'Mode apa yang digunakan?', 'Hanya MOCK dan Copilot SDK. Tidak ada API key yang perlu diisi.', { dark: true });
  const modes = [
    {
      x: 0.7, title: 'MOCK', fill: C.sage, ink: C.forest,
      description: 'Simulasi dengan template.\nTidak memanggil model AI.',
      details: 'Tanpa login Copilot.\nTanpa API key.\nTidak memakai kuota akun.',
    },
    {
      x: 6.81, title: 'Copilot SDK', fill: C.green, ink: C.white,
      description: 'AI melalui login Copilot CLI.\nMemakai kuota akun GitHub.',
      details: 'Model dipilih di server.\nPerlu izin dan persetujuan.\nHasil tetap ditinjau manusia.',
    },
  ];
  for (const mode of modes) {
    rect(slide, mode.x, 2.78, 5.82, 3.36, mode.fill);
    text(slide, mode.title, mode.x + 0.32, 3.07, 5.14, 0.59, {
      fontSize: 30, bold: true, color: mode.ink,
    });
    text(slide, mode.description, mode.x + 0.33, 3.86, 5.12, 0.75, {
      fontSize: 19, color: mode.ink,
    });
    line(slide, mode.x + 0.33, 4.77, 5.12, mode.x < 1 ? 'BDCFBF' : '628577');
    text(slide, mode.details, mode.x + 0.33, 5.0, 5.12, 1.02, {
      fontSize: 18, color: mode.ink,
    });
  }
  text(slide, 'Default: MOCK. Kuota/biaya Copilot mengikuti akun; kualitas hasil nyata belum diverifikasi.', 0.77, 6.56, 11.82, 0.29, {
    fontSize: 14, color: C.gold,
  });
  note(slide, 'Pemrosesan baru hanya menyediakan MOCK dan Copilot SDK. MOCK memakai template deterministik, tanpa panggilan model atau kuota. Copilot SDK memakai OAuth Copilot CLI lokal, bukan API key atau token yang disalin ke aplikasi. Model dipilih eksplisit melalui COPILOT_MODEL dan dikunci per percobaan, tanpa fallback. Model harus tersedia dan diizinkan pada akun; perlu konfigurasi serta persetujuan per percobaan. Kuota/AI credits dan biaya mengikuti GitHub, bukan jaminan gratis tanpa batas. Status siap hanya konfigurasi; kualitas hasil nyata belum diverifikasi. Agent/task/workflow dan kantor virtual tetap demo. Harga, kebutuhan pasar, serta kelayakan usaha tetap perlu diperiksa pengguna.', ['docs/copilot-sdk.md', 'src/features/analyses/ai-settings.tsx', 'src/config/env.ts']);
}

function nextStepsSlide() {
  const slide = newSlide('Rencana berikutnya');
  heading(slide, 'Apa langkah berikutnya?', 'Buktikan manfaatnya, lalu siapkan rilis yang lebih andal.');
  rect(slide, 0.69, 2.71, 4.01, 3.84, C.forest);
  text(slide, 'PRIORITAS TERDEKAT', 1.02, 3.07, 3.34, 0.23, {
    fontSize: 11, bold: true, color: C.gold, charSpacing: 0.7,
  });
  text(slide, 'Buktikan\nmanfaat\nlebih dulu.', 1.0, 3.6, 3.33, 2.07, {
    fontSize: 38, bold: true, color: C.white,
  });
  text(slide, 'Prototipe adalah awal,\nbukan bukti keberhasilan.', 1.04, 5.73, 3.3, 0.61, {
    fontSize: 17, color: C.light,
  });
  const steps = [
    ['Uji kualitas Copilot', 'Uji contoh non-sensitif dengan izin; nilai relevansi, asumsi, dan kegagalan.'],
    ['Uji bersama calon pengguna', 'Periksa apakah hasil dipahami dan membantu mereka menentukan langkah berikutnya.'],
    ['Perbaiki, lalu rilis terbatas', 'Benahi temuan; lengkapi akun, akses data, backup, dan job yang tahan restart.'],
  ];
  for (const [index, [title, body]] of steps.entries()) {
    const y = 2.86 + index * 1.26;
    circle(slide, 5.18, y, 0.43, C.sage);
    text(slide, String(index + 1), 5.18, y + 0.06, 0.43, 0.29, {
      fontSize: 17, bold: true, align: 'center',
    });
    text(slide, title, 5.94, y - 0.03, 6.58, 0.42, {
      fontSize: 23, bold: true,
    });
    text(slide, body, 5.96, y + 0.52, 6.53, 0.64, {
      fontSize: 18, color: C.muted,
    });
    if (index < 2) line(slide, 5.96, y + 1.1, 6.52);
  }
  note(slide, 'Prioritas yang diusulkan adalah menguji kualitas keluaran AI dengan izin dan data non-sensitif, menguji manfaat bersama calon pengusaha/UMKM, lalu memperbaiki temuan dan menyiapkan prasyarat rilis terbatas. Ini rencana ke depan, bukan kegiatan yang diklaim sudah dilaksanakan. Kriteria praktis uji pengguna: apakah isi dimengerti dan apakah pengguna dapat menjelaskan langkah berikutnya.', ['docs/spesifikasi-produk.md', 'README.md, batas prototipe', 'src/features/status/feature-status.ts']);
}

async function main() {
  for (const file of [logoPath, screenshotPath]) {
    assert.ok(fs.existsSync(file), `Aset presentasi tidak ditemukan: ${file}`);
  }
  const counts = featureCounts();
  coverSlide();
  rationaleSlide();
  usersSlide();
  workflowSlide();
  outputsSlide();
  financeSlide();
  progressSlide(counts);
  interfaceSlide();
  modesSlide();
  nextStepsSlide();
  validateLayout();

  const zip = await JSZip.loadAsync(await pptx.write({ outputType: 'nodebuffer', compression: true }));
  const slideFiles = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  const noteFiles = Object.keys(zip.files).filter((name) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name));
  assert.equal(slideFiles.length, 10, 'PPTX tidak memuat tepat 10 slide.');
  assert.equal(noteFiles.length, 10, 'Setiap slide harus mempunyai catatan pembicara.');
  for (const file of slideFiles) {
    const xml = await zip.file(file).async('string');
    assert.ok(xml.includes('</p:clrMapOvr>'), `Struktur slide tidak dikenali: ${file}`);
    zip.file(file, xml.replace('</p:clrMapOvr>',
      '</p:clrMapOvr><p:transition spd="med" advClick="1"><p:fade/></p:transition>'));
  }
  fs.writeFileSync(outputPath, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log(`PPTX revisi siap: ${outputPath}`);
  console.log(`Validasi: 10 slide, 10 catatan pembicara, ${textBoxes.length} kotak teks tidak bertumpuk, semua objek berada di dalam slide.`);
  console.log(`Katalog: ${counts.implemented} terimplementasi / ${counts.partial} parsial / ${counts.not_implemented} belum tersedia.`);
  console.log('Contoh keuangan: omzet Rp225.000 - biaya Rp200.000 = laba operasional Rp25.000; impas 14 porsi.');
  console.log('Tetap periksa render PowerPoint: pemeriksaan koordinat tidak membuktikan teks bebas overflow.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

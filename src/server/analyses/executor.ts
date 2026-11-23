import "server-only";
import { businessPlanSchema, copilotOpportunityResultSchema, type Analysis, type AnalysisInput, type Blueprint, type BusinessPlan, type Marketing, type OpportunityResult } from "@/features/analyses/analysis-contract";
import { configuredBusinessExecutor } from "@/server/agents/configured-provider";
import { AgentRunError } from "@/features/agent-registry/run-contract";
import type { ModelConfig } from "@/server/agents/model-instructions";

export type AnalysisOperation = "analysis" | "plan";
export type AnalysisExecutor = (operation: AnalysisOperation, analysis: Analysis, signal: AbortSignal) => Promise<unknown>;
// Strategi simulasi MOCK: kanal umum dengan persen tetap; anggaran bulanan 10 persen alokasi ide.
function mockMarketing(input: AnalysisInput, estimatedCapital: number): Marketing {
  const area = cut(input.location, 80), customers = cut(input.targetCustomers, 80), interest = cut(input.interests, 60);
  return {
    positioning: `Tawarkan ${interest} yang praktis dan dapat dipercaya untuk ${customers} di ${area}, dengan pesan yang jelas tentang manfaat dan harga.`,
    monthlyBudget: Math.min(estimatedCapital, thousand(estimatedCapital * 0.1)),
    segments: [{ name: customers, need: "Ingin solusi yang cepat, mudah dipesan, dan harganya jelas.", message: `Pesan mudah lewat WhatsApp, layanan untuk ${customers} di ${area}.` }],
    channels: [
      { channel: "Instagram dan WhatsApp", why: "Biaya rendah dan langsung berinteraksi dengan pelanggan.", tactics: ["Unggah foto produk dan testimoni 3 kali seminggu", "Pakai status WhatsApp dan daftar siaran untuk pelanggan lama"], budgetShare: 40 },
      { channel: "Poster dan spanduk di sekitar lokasi", why: "Dilihat langsung oleh calon pembeli di area yang sama.", tactics: [`Pasang poster di titik ramai ${area}`, "Cantumkan nomor WhatsApp dan penawaran perkenalan"], budgetShare: 35 },
      { channel: "Rekomendasi dan komunitas", why: "Kepercayaan lebih mudah dibangun lewat orang yang dikenal.", tactics: ["Beri potongan kecil bagi pelanggan yang mengajak teman", "Ikut komunitas atau grup lokal yang sesuai"], budgetShare: 25 },
    ],
    offers: ["Harga perkenalan atau paket hemat untuk 10 pembeli pertama", "Bonus kecil untuk pembeli yang mengulang pesanan"],
    calendar: [
      { week: "Minggu 1", focus: "Siapkan materi", actions: ["Foto produk dan buat poster di Studio Desain", "Tentukan harga perkenalan", "Siapkan akun dan nomor WhatsApp usaha"] },
      { week: "Minggu 2", focus: "Kenalkan ke lingkungan terdekat", actions: ["Pasang poster di titik ramai", "Tawarkan ke 10 calon pelanggan secara langsung", "Catat pertanyaan yang sering muncul"] },
      { week: "Minggu 3", focus: "Perbanyak jangkauan", actions: ["Unggah konten rutin di media sosial", "Minta testimoni dari pembeli pertama", "Mulai program ajak teman"] },
      { week: "Minggu 4", focus: "Evaluasi dan perbaiki", actions: ["Bandingkan penjualan dengan target di Kalender Usaha", "Hentikan kanal yang tidak menghasilkan", "Tambah anggaran pada kanal yang berhasil"] },
    ],
    metrics: [{ metric: "Pesanan dari tiap kanal", target: "Minimal 1 pesanan per minggu dari setiap kanal" }, { metric: "Pelanggan yang membeli lagi", target: "Minimal 3 dari 10 pembeli pertama" }, { metric: "Biaya promosi dibanding omzet", target: "Di bawah 15 persen omzet" }],
  };
}

const limitations = ["MOCK: ilustrasi pengujian backend, bukan rekomendasi AI atau riset pasar.", "Angka hanya untuk menguji alur; validasi pelanggan dan biaya nyata diperlukan."];

const cut = (value: string, max: number) => value.length > max ? `${value.slice(0, max - 1).trimEnd()}\u2026` : value;
const thousand = (value: number) => Math.round(value / 1000) * 1000;
const UNIT_BY_MODEL: Record<AnalysisInput["businessModel"], string> = { undecided: "unit", production: "produk", reseller: "barang", on_demand: "pesanan", service: "layanan", other: "unit" };

// Angka simulasi MOCK diturunkan dari modal dan harga/biaya profil agar alur lengkap dapat diuji; bukan data pasar.
function mockBlueprint(input: AnalysisInput, estimatedCapital: number): Blueprint {
  const price = input.unitPrice ?? Math.min(150000, Math.max(5000, thousand(input.capital / 400)));
  const cost = input.unitCost ?? thousand(price * 0.6);
  const unitProfit = Math.max(price - cost, 0);
  const fixed = input.capital > 0 ? [
    { item: "Transport dan pulsa/internet (simulasi)", amount: thousand(input.capital * 0.03) },
    { item: "Penyusutan alat dan biaya kecil lain (simulasi)", amount: thousand(input.capital * 0.02) },
  ] : [];
  const fixedTotal = fixed.reduce((total, row) => total + row.amount, 0);
  const base = unitProfit > 0 ? Math.max(10, Math.ceil((fixedTotal + input.capital * 0.08) / unitProfit)) : 30;
  const shares = [["Peralatan dan perlengkapan utama (simulasi)", 0.35], ["Stok atau bahan awal (simulasi)", 0.25], ["Promosi, kemasan, dan materi cetak (simulasi)", 0.15], ["Administrasi dan perizinan sederhana (simulasi)", 0.1]] as const;
  const startup: { item: string; amount: number }[] = shares.map(([item, share]) => ({ item, amount: Math.floor(estimatedCapital * share) }));
  startup.push({ item: "Cadangan operasional bulan pertama (simulasi)", amount: estimatedCapital - startup.reduce((total, row) => total + row.amount, 0) });
  const area = cut(input.location, 80), customers = cut(input.targetCustomers, 80), skills = cut(input.resources, 80);
  return {
    unit: UNIT_BY_MODEL[input.businessModel], sellingPrice: price, variableCost: cost,
    monthlyUnits: { low: Math.round(base * 0.5), base, high: Math.round(base * 1.5) },
    startupBudget: startup, monthlyFixed: fixed,
    timeline: [
      { phase: "Persiapan", period: "Minggu 1", activities: [`Tentukan satu penawaran utama untuk ${customers}`, "Hitung ulang biaya dengan harga pemasok nyata", "Siapkan nama, kontak, dan foto produk"] },
      { phase: "Uji coba kecil", period: "Minggu 2-3", activities: [`Tawarkan ke 10 calon pelanggan di ${area}`, "Catat jumlah yang berminat dan alasan menolak", "Jual dalam jumlah kecil sebelum membeli stok besar"] },
      { phase: "Peluncuran", period: "Bulan 2", activities: ["Mulai promosi rutin lewat poster dan media sosial", "Catat omzet, biaya, dan laba setiap minggu", "Perbaiki harga atau paket berdasarkan keluhan pelanggan"] },
      { phase: "Evaluasi dan pengembangan", period: "Bulan 3", activities: ["Bandingkan hasil dengan skenario Sepi, Target utama, dan Ramai", "Putuskan lanjut, ubah, atau hentikan berdasarkan data penjualan", "Tambah produk atau kanal hanya jika target utama tercapai"] },
    ],
    promotion: [`Pasang poster dan spanduk di sekitar ${area}`, "Unggah foto produk dan testimoni pelanggan di Instagram atau WhatsApp", "Beri harga perkenalan atau paket hemat untuk pembeli pertama"],
    successTargets: [{ metric: "Penjualan per bulan", target: `Mencapai target utama (${base} ${UNIT_BY_MODEL[input.businessModel]})` }, { metric: "Pelanggan yang membeli lagi", target: "Minimal 3 dari 10 pembeli pertama" }, { metric: "Laba bulanan", target: "Positif sejak bulan ketiga" }],
    strengths: [`Menyesuaikan kemampuan Anda: ${skills}`, `Menyasar pelanggan yang jelas: ${customers}`, "Biaya awal dibagi per kebutuhan sehingga mudah dikontrol", "Ada jadwal uji coba sebelum modal dipakai penuh"],
  };
}

export const executeAnalysis: AnalysisExecutor = async (operation, analysis, signal) => {
  signal.throwIfAborted();
  const selected = analysis.result?.ideas.find((idea) => idea.id === analysis.selectedIdeaId);
  if (operation === "plan" && !selected) throw new AgentRunError("INVALID_INPUT", "Pilih ide dari hasil analisis terlebih dahulu.");
  if (analysis.mode !== "mock") {
    const config: ModelConfig = {
      id: operation === "analysis" ? "business-opportunities" : "business-plan",
      role: "Pendamping perencanaan usaha berbasis input pengguna",
      instructions: [
        operation === "analysis" ? "Susun maksimal tiga hipotesis ide, bukan peluang pasar yang telah terbukti. Gunakan ID idea-1 sampai idea-3 yang unik."
          : "Buat draf rencana hanya untuk selectedIdea; pertahankan ideaId yang sama.",
        "Input adalah satu-satunya sumber, bukan data pasar terverifikasi. Rincikan asumsi, risiko, keterbatasan dan langkah validasi pelanggan.",
        "Jika purpose develop, kembangkan initialIdea dalam bidang yang sama; jangan beralih ke usaha lain. Pertimbangkan businessModel jika sudah ditentukan.",
        "unitCost dan unitPrice adalah perkiraan pengguna, null berarti belum diketahui. Jangan mengarang harga atau menganggap selisihnya laba bersih; belum ada bukti volume penjualan atau biaya lain.",
        "Nilai modal/biaya dalam IDR adalah ilustrasi alokasi yang harus diberi label asumsi, bukan harga aktual. Setiap estimasi ide dan total biaya rencana tidak boleh melebihi capital.",
        "Jangan menjanjikan keuntungan, permintaan pasar, keberhasilan atau pengurangan kerugian.",
        "Hubungkan alasan setiap ide dengan minat, lokasi, target pelanggan, kemampuan/sumber daya, kendala, status dan modal dari input. Jelaskan trade-off; jangan sekadar mengulang template umum.",
        "Untuk discover, berikan dua atau tiga alternatif berbeda yang masuk akal; untuk develop, berikan dua atau tiga strategi pengembangan ide awal. Jangan berpura-pura telah mewawancarai pelanggan atau memeriksa pemasok.",
        "Langkah validasi harus dapat dilakukan pengguna dalam skala kecil: siapa yang ditanya, apa yang diuji, dan kriteria lanjut/hentikan sebagai target asumsi, bukan temuan riset.",
        "Rencana memuat pelanggan, penawaran, kanal, langkah awal berurutan, rincian alokasi biaya dan dana yang belum dialokasikan. Modal nol berarti biaya awal nol; sarankan validasi tanpa pembelian. Jangan membuat proyeksi omzet tanpa volume dan sumber.",
        "Tuliskan secara ringkas agar JSON lengkap dalam batas token. Rekomendasi adalah hipotesis, bukan bukti kelayakan.",
      ],
      constraints: ["Tidak browsing, transaksi, publikasi atau tindakan bisnis otomatis. Hasil wajib ditinjau manusia."],
    };
    return configuredBusinessExecutor(analysis.mode, analysis.attempts.at(-1)?.model)(config, { input: analysis.input, selectedIdea: selected ?? null }, operation === "analysis" ? copilotOpportunityResultSchema : businessPlanSchema, signal);
  }
  if (operation === "analysis") {
    const developing = analysis.input.purpose === "develop";
    const idea = analysis.input.initialIdea.slice(0,200);
    return {
      summary: developing ? `MOCK: dua template pengembangan untuk "${idea}". Bukan penilaian kelayakan atau rekomendasi pasar.`
        : "MOCK: dua contoh hipotesis untuk menguji alur. Belum menilai kelayakan bisnis pengguna.",
      ideas: [
        { id: "idea-1", title: developing ? "Uji penawaran sederhana (MOCK)" : "Contoh jasa berbasis keahlian (MOCK)",
          description: developing ? `Batasi satu penawaran dari ide "${idea}" untuk diuji kepada target pelanggan.` : "Ilustrasi layanan kecil untuk diuji secara manual.", rationale: "Template pengujian, bukan kecocokan bisnis yang telah dianalisis.",
          estimatedCapital: Math.floor(analysis.input.capital / 4), assumptions: ["Alokasi ilustrasi seperempat modal, bukan estimasi biaya pasar."], risks: ["Kebutuhan pelanggan belum diketahui."], validationSteps: ["Wawancarai calon pelanggan sebelum mengeluarkan biaya."],
          blueprint: mockBlueprint(analysis.input, Math.floor(analysis.input.capital / 4)), marketing: mockMarketing(analysis.input, Math.floor(analysis.input.capital / 4)) },
        { id: "idea-2", title: "Contoh produk pesanan terbatas (MOCK)",
          description: developing ? `Uji minat terhadap "${idea}" melalui daftar minat sebelum menyediakan stok. Ini template, bukan bukti permintaan.` : "Ilustrasi pengujian produk dengan jumlah terbatas.", rationale: "Template pengujian, bukan rekomendasi produk tertentu.",
          estimatedCapital: Math.floor(analysis.input.capital / 2), assumptions: ["Alokasi ilustrasi setengah modal, bukan harga produksi aktual."], risks: ["Biaya dan permintaan belum diverifikasi."], validationSteps: ["Verifikasi harga pemasok dan minat pelanggan tanpa menjanjikan stok."],
          blueprint: mockBlueprint(analysis.input, Math.floor(analysis.input.capital / 2)), marketing: mockMarketing(analysis.input, Math.floor(analysis.input.capital / 2)) },
      ], limitations,
    } satisfies OpportunityResult;
  }
  if (!selected) throw new AgentRunError("INVALID_INPUT", "Ide terpilih tidak tersedia.");
  return {
    ideaId: selected.id, title: `Draf ${selected.title}`, overview: "MOCK: draf kerangka yang perlu dilengkapi pengguna, bukan rencana bisnis tervalidasi.",
    customers: analysis.input.targetCustomers, offer: selected.description,
    channels: ["Tentukan saluran setelah wawancara pelanggan."], firstSteps: selected.validationSteps,
    costs: [{ item: "Alokasi uji ilustratif; bukan biaya terverifikasi", estimate: selected.estimatedCapital }],
    assumptions: selected.assumptions, risks: selected.risks, limitations,
  } satisfies BusinessPlan;
};

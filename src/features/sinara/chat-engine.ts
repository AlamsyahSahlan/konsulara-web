import { QUICK_COMPLAINTS, findComplaint } from "@/features/sinara/categories";
import {
  DURATION_LABEL, LEVEL_LABEL, STAGE_LABEL, TREND_LABEL, diagnose,
  type Diagnosis, type Duration, type Facts, type Stage, type Trend,
} from "@/features/sinara/diagnosis";

export type FactKey = keyof Facts;
export type QuickReply = { label: string; value: string };
export type AgentMessage = { text: string; quickReplies?: QuickReply[]; diagnosis?: Diagnosis };

export type ChatState = {
  userTexts: string[];
  complaintIds: string[];
  facts: Facts;
  asked: FactKey[];
  pending: FactKey | null;
};

export const SAFETY_MESSAGE =
  "Aku turut prihatin dengan beban yang kamu rasakan. Keselamatanmu lebih penting daripada urusan usaha. Mohon hubungi orang terdekat atau tenaga profesional kesehatan jiwa dan layanan darurat setempat sekarang juga. Urusan bisnis bisa dibicarakan nanti.";

const SAFETY_PATTERN = /(bunuh diri|akhiri hidup|mengakhiri hidup|tidak ingin hidup|ingin mati|menyakiti diri)/i;
export function isCrisisMessage(text: string): boolean {
  return SAFETY_PATTERN.test(text);
}

const HANDOFF_PATTERN = /\b(langsung ke konsultan|buat janji|hubungkan|pilih konsultan)\b/i;

const QUESTION_ORDER: readonly FactKey[] = ["stage", "trend", "duration"];

const QUESTIONS: Record<FactKey, { text: string; options: readonly QuickReply[] }> = {
  stage: {
    text: "Supaya arahanku lebih tepat, usaha kamu saat ini ada di tahap mana?",
    options: (Object.keys(STAGE_LABEL) as Stage[]).map((key) => ({ label: STAGE_LABEL[key], value: `fact:stage=${key}` })),
  },
  trend: {
    text: "Bagaimana kondisi penjualan atau pendapatan belakangan ini?",
    options: (Object.keys(TREND_LABEL) as Trend[]).map((key) => ({ label: TREND_LABEL[key], value: `fact:trend=${key}` })),
  },
  duration: {
    text: "Sudah berapa lama masalah ini berlangsung?",
    options: (Object.keys(DURATION_LABEL) as Duration[]).map((key) => ({ label: DURATION_LABEL[key], value: `fact:duration=${key}` })),
  },
};

export function complaintReplies(limit = 6): QuickReply[] {
  return QUICK_COMPLAINTS.slice(0, limit).map((item) => ({ label: item.label, value: `complaint:${item.id}` }));
}

export function initialChatState(): ChatState {
  return { userTexts: [], complaintIds: [], facts: {}, asked: [], pending: null };
}

export function greeting(): AgentMessage {
  return {
    text: "Halo! Aku Agen Chat Konsulara. Ceritakan masalah bisnismu, atau pilih keluhan yang paling mendekati. Aku akan membantu mengenali bidang masalahnya lalu mengarahkanmu ke konsultan yang tepat. Aku asisten otomatis (MOCK), bukan pengganti konsultan manusia.",
    quickReplies: complaintReplies(),
  };
}

export function greetingAI(provider: "copilot" | "gemini" = "copilot"): AgentMessage {
  if (provider === "gemini") {
    return {
      text: "Halo! Aku CHIKA, asisten AI Konsulara lewat Gemini. Tanya apa saja: masalah usaha, ide bisnis, bantuan menulis, atau hal lain. Kalau soal masalah usaha, aku juga akan menyarankan konsultan manusia yang cocok.",
      quickReplies: complaintReplies(),
    };
  }
  return {
    text: "Halo! Aku Agen Chat Konsulara, didukung model AI lewat Copilot SDK. Ceritakan masalah bisnismu dengan bahasamu sendiri. Aku akan mengenali bidang masalahnya dan menyarankan konsultan manusia yang cocok. Jawabanku hipotesis awal, bukan pengganti konsultan.",
    quickReplies: complaintReplies(),
  };
}

function extractFacts(text: string, pending: FactKey | null): Facts {
  const lower = text.toLowerCase();
  const facts: Facts = {};
  if (/(belum (punya|mulai|buka)|baru punya ide|mau (mulai|buka)|ingin (mulai|buka))/.test(lower)) facts.stage = "ide";
  else if (pending === "stage") {
    if (/(lebih dari|di atas|>)\s*(3|tiga|5|lima)\s*tahun|mapan/.test(lower)) facts.stage = "mapan";
    else if (/(1|2|3|satu|dua|tiga)\s*tahun/.test(lower)) facts.stage = "berjalan";
    else if (/(baru|bulan)/.test(lower)) facts.stage = "baru";
  }
  if (/(turun|menurun|merosot|anjlok|sepi|berkurang)/.test(lower)) facts.trend = "turun";
  else if (/(naik|meningkat|bertambah)/.test(lower)) facts.trend = "naik";
  else if (/(stabil|stagnan|datar|tetap)/.test(lower)) facts.trend = "stabil";
  if (/(setahun|bertahun|\d+\s*tahun|lebih dari setahun)/.test(lower)) facts.duration = "tahun";
  else if (/(berbulan|beberapa bulan|\d+\s*bulan)/.test(lower)) facts.duration = "bulan";
  else if (/(minggu|pekan|baru-baru ini|akhir-akhir ini)/.test(lower)) facts.duration = "minggu";
  return facts;
}

function nextQuestion(state: ChatState): FactKey | null {
  for (const key of QUESTION_ORDER) {
    if (state.facts[key] || state.asked.includes(key)) continue;
    // Usaha yang baru berupa ide belum punya tren pendapatan.
    if (state.facts.stage === "ide" && key !== "stage") continue;
    return key;
  }
  return null;
}

function parseAction(value: string): { kind: "fact"; key: FactKey; option: string } | { kind: "complaint"; id: string } | { kind: "handoff" } | null {
  const fact = /^fact:(stage|trend|duration)=(\w+)$/.exec(value);
  if (fact) return { kind: "fact", key: fact[1] as FactKey, option: fact[2] };
  const complaint = /^complaint:([\w-]+)$/.exec(value);
  if (complaint && findComplaint(complaint[1])) return { kind: "complaint", id: complaint[1] };
  if (value === "act:cukup") return { kind: "handoff" };
  return null;
}

const VALID: Record<FactKey, readonly string[]> = {
  stage: Object.keys(STAGE_LABEL),
  trend: Object.keys(TREND_LABEL),
  duration: Object.keys(DURATION_LABEL),
};

export function displayText(value: string): string {
  const action = parseAction(value);
  if (!action) return value;
  if (action.kind === "complaint") return findComplaint(action.id)?.label ?? value;
  if (action.kind === "handoff") return "Cukup, hubungkan saya ke konsultan";
  const labels = { stage: STAGE_LABEL, trend: TREND_LABEL, duration: DURATION_LABEL }[action.key] as Record<string, string>;
  return labels[action.option] ?? value;
}

function summarize(diagnosis: Diagnosis): string {
  const level = `Keyakinan ${LEVEL_LABEL[diagnosis.confidence].toLowerCase()}, tingkat urgensi ${LEVEL_LABEL[diagnosis.urgency].toLowerCase()}.`;
  return `${diagnosis.summary} ${level}`;
}

// Agen Chat (MOCK): alur tanya-jawab berbasis aturan. Tidak memanggil model AI dan tidak menyimpan percakapan ke server.
export function respond(previous: ChatState, input: string): { state: ChatState; replies: AgentMessage[] } {
  const value = input.trim().slice(0, 1000);
  if (!value) return { state: previous, replies: [] };
  if (SAFETY_PATTERN.test(value)) return { state: previous, replies: [{ text: SAFETY_MESSAGE }] };

  const state: ChatState = { ...previous, userTexts: [...previous.userTexts], complaintIds: [...previous.complaintIds], facts: { ...previous.facts }, asked: [...previous.asked] };
  const action = parseAction(value);
  let handoff = false;

  if (action?.kind === "fact") {
    if (VALID[action.key].includes(action.option)) (state.facts as Record<string, string>)[action.key] = action.option;
  } else if (action?.kind === "complaint") {
    if (!state.complaintIds.includes(action.id)) state.complaintIds.push(action.id);
  } else if (action?.kind === "handoff" || HANDOFF_PATTERN.test(value)) {
    handoff = true;
  } else {
    state.userTexts.push(value);
    Object.assign(state.facts, extractFacts(value, previous.pending));
  }
  state.pending = null;

  const diagnosis = diagnose({ text: state.userTexts.join(" . "), complaintIds: state.complaintIds, facts: state.facts });
  if (!diagnosis.primary) {
    return {
      state,
      replies: [{
        text: handoff
          ? "Aku perlu sedikit cerita dulu sebelum bisa mengarahkanmu. Apa masalah utama bisnismu saat ini?"
          : "Terima kasih sudah bercerita. Aku belum bisa menangkap bidang masalahnya. Coba jelaskan lebih rinci (misalnya tentang omzet, stok, karyawan, atau izin), atau pilih salah satu keluhan ini.",
        quickReplies: complaintReplies(),
      }],
    };
  }

  const replies: AgentMessage[] = [{ text: summarize(diagnosis), diagnosis }];
  const next = handoff ? null : nextQuestion(state);
  if (next) {
    state.asked.push(next);
    state.pending = next;
    replies.push({ text: QUESTIONS[next].text, quickReplies: [...QUESTIONS[next].options, { label: "Cukup, hubungkan ke konsultan", value: "act:cukup" }] });
  } else {
    replies.push({
      text: handoff
        ? "Baik. Berikut konsultan yang paling cocok. Pilih salah satu untuk melihat profil dan jadwalnya."
        : "Informasi sudah cukup. Pilih konsultan di atas untuk membuat janji, atau lanjut bercerita bila ada hal lain.",
    });
  }
  return { state, replies };
}

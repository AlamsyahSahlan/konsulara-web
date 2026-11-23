import "server-only";
import { z } from "zod";

import { CATEGORIES, type CategoryId } from "@/features/sinara/categories";
import { QUESTION_LIMITS, SEED_QUESTIONS, isNonEmpty, validateQuestion } from "@/features/sinara/community";
import { findConsultant } from "@/features/sinara/consultants";
import { apiLimiter } from "@/server/http/rate-limit";
import { audit, getDb, newId, nowIso, row, rows, transaction } from "@/server/platform/db";
import { forbidden, invalid, notFound, PlatformError } from "@/server/platform/errors";
import { getByOwner, getRecord } from "@/server/platform/consultants";
import { notify } from "@/server/platform/notify";
import type { SessionUser } from "@/server/platform/auth";

const CATEGORY_IDS = CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]];

export const questionSchema = z.strictObject({
  title: z.string().max(300), body: z.string().max(3000), category: z.enum(CATEGORY_IDS), askedBy: z.string().max(100),
});
export const answerSchema = z.strictObject({ text: z.string().max(3000), consultantId: z.string().max(80).optional() });

export type AnswerDto = { id: string; consultantId: string; consultantName: string; consultantTitle: string; consultantReal: boolean; photoUrl: string | null; text: string; createdAt: string };
export type QuestionDto = { id: string; title: string; body: string; category: CategoryId; askedBy: string; createdAt: string; mine: boolean; answers: AnswerDto[] };

function answerDto(value: { id: string; consultant_id: string; text: string; created_at: string }): AnswerDto {
  const demo = findConsultant(value.consultant_id);
  const record = demo ? undefined : getRecord(value.consultant_id);
  return {
    id: value.id, consultantId: value.consultant_id, consultantName: demo?.name ?? record?.name ?? "Konsultan", consultantTitle: demo?.title ?? record?.title ?? "",
    consultantReal: !demo, photoUrl: record?.photoUrl ?? null, text: value.text, createdAt: value.created_at,
  };
}

function toDto(value: { id: string; title: string; body: string; category: CategoryId; asked_by: string; created_at: string; user_id: string }, viewer: SessionUser | null): QuestionDto {
  const answers = rows<{ id: string; consultant_id: string; text: string; created_at: string }>(getDb().prepare("SELECT id, consultant_id, text, created_at FROM answers WHERE question_id=? AND hidden=0 ORDER BY created_at").all(value.id)).map(answerDto);
  return { id: value.id, title: value.title, body: value.body, category: value.category, askedBy: value.asked_by, createdAt: value.created_at, mine: viewer?.id === value.user_id, answers };
}

export function listQuestions(viewer: SessionUser | null): QuestionDto[] {
  return rows<Parameters<typeof toDto>[0]>(getDb().prepare("SELECT * FROM questions WHERE hidden=0 ORDER BY created_at DESC LIMIT 200").all()).map((item) => toDto(item, viewer));
}

// Jawaban konsultan nyata atas pertanyaan contoh bawaan (yang tidak ada di tabel questions).
export function answersForSeed(): Record<string, AnswerDto[]> {
  const result: Record<string, AnswerDto[]> = {};
  for (const item of rows<{ id: string; question_id: string; consultant_id: string; text: string; created_at: string }>(getDb().prepare("SELECT id, question_id, consultant_id, text, created_at FROM answers WHERE hidden=0 ORDER BY created_at").all())) {
    if (SEED_QUESTIONS.some((seed) => seed.id === item.question_id)) (result[item.question_id] ??= []).push(answerDto(item));
  }
  return result;
}

export function getQuestion(id: string, viewer: SessionUser | null): QuestionDto | undefined {
  const found = row<Parameters<typeof toDto>[0]>(getDb().prepare("SELECT * FROM questions WHERE id=? AND hidden=0").get(id));
  return found ? toDto(found, viewer) : undefined;
}

export function createQuestion(user: SessionUser, input: z.infer<typeof questionSchema>): QuestionDto {
  try { apiLimiter.consume(`question:${user.id}`, 5, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak pertanyaan dalam satu jam. Coba lagi nanti.", 900); }
  if (user.role === "admin") throw forbidden("Akun admin tidak dapat mengajukan pertanyaan.");
  const problem = validateQuestion(input);
  if (problem) throw invalid(problem);
  const id = `tanya-${newId()}`;
  transaction((db) => {
    db.prepare("INSERT INTO questions (id,user_id,title,body,category,asked_by,created_at) VALUES (?,?,?,?,?,?,?)").run(id, user.id, input.title.trim(), input.body.trim(), input.category, input.askedBy.trim(), nowIso());
    audit(user.id, "question.create", id);
  });
  return getQuestion(id, user)!;
}

export function createAnswer(user: SessionUser, questionId: string, input: z.infer<typeof answerSchema>): AnswerDto {
  try { apiLimiter.consume(`answer:${user.id}`, 20, 3600000); }
  catch { throw new PlatformError("RATE_LIMITED", "Terlalu banyak jawaban dalam satu jam.", 900); }
  const dbQuestion = row<{ id: string; user_id: string; category: CategoryId; title: string }>(getDb().prepare("SELECT id, user_id, category, title FROM questions WHERE id=? AND hidden=0").get(questionId));
  const seed = SEED_QUESTIONS.find((item) => item.id === questionId);
  const category = dbQuestion?.category ?? seed?.category;
  if (!category) throw notFound("Pertanyaan");
  let consultantId: string;
  if (user.role === "admin") {
    // Admin menjawab atas nama profil contoh sebagai operator.
    if (!input.consultantId || !findConsultant(input.consultantId)) throw invalid("Pilih profil contoh yang dijawab oleh operator.");
    consultantId = input.consultantId;
  } else {
    const own = getByOwner(user.id);
    if (!own || own.status !== "verified") throw forbidden("Hanya konsultan terverifikasi yang dapat menjawab.");
    if (!own.categories.includes(category)) throw forbidden("Kamu hanya dapat menjawab pertanyaan di bidang keahlianmu.");
    consultantId = own.id;
  }
  if (!isNonEmpty(input.text, QUESTION_LIMITS.answer)) throw invalid(`Jawaban ${QUESTION_LIMITS.answer[0]}-${QUESTION_LIMITS.answer[1]} karakter.`);
  const id = `jawab-${newId()}`;
  transaction((db) => {
    db.prepare("INSERT INTO answers (id,question_id,consultant_id,user_id,text,created_at) VALUES (?,?,?,?,?,?)").run(id, questionId, consultantId, user.id, input.text.trim(), nowIso());
    audit(user.id, "answer.create", id, questionId);
  });
  if (dbQuestion) notify({ userId: dbQuestion.user_id, event: "question.answered", title: "Pertanyaanmu dijawab", body: `Konsultan menjawab: ${dbQuestion.title}`, link: `/komunitas/${questionId}`, whatsapp: true });
  return answerDto({ id, consultant_id: consultantId, text: input.text.trim(), created_at: nowIso() });
}

// Pertanyaan yang belum dijawab konsultan ini, dari bidang keahliannya (DB dan contoh bawaan).
export function pendingForConsultant(consultantId: string, categories: readonly CategoryId[]): { id: string; title: string; body: string; category: CategoryId; seed: boolean }[] {
  const answered = new Set(rows<{ question_id: string }>(getDb().prepare("SELECT question_id FROM answers WHERE consultant_id=?").all(consultantId)).map((item) => item.question_id));
  const fromDb = rows<{ id: string; title: string; body: string; category: CategoryId }>(getDb().prepare("SELECT id,title,body,category FROM questions WHERE hidden=0 ORDER BY created_at DESC LIMIT 100").all())
    .map((item) => ({ ...item, seed: false }));
  const fromSeed = SEED_QUESTIONS.map((item) => ({ id: item.id, title: item.title, body: item.body, category: item.category, seed: true }));
  return [...fromDb, ...fromSeed].filter((item) => categories.includes(item.category) && !answered.has(item.id)).slice(0, 8);
}

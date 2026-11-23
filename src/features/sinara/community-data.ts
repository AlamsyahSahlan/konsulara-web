"use client";

import { useMemo } from "react";

import { useApi } from "@/features/platform/use-api";
import { SEED_QUESTIONS } from "@/features/sinara/community";
import { findConsultant } from "@/features/sinara/consultants";
import type { AnswerDto, QuestionDto } from "@/server/platform/community";

export type ThreadQuestion = QuestionDto & { seed: boolean };

function seedAnswer(answer: { id: string; consultantId: string; text: string; createdAt: string }): AnswerDto {
  const consultant = findConsultant(answer.consultantId);
  return {
    id: answer.id, consultantId: answer.consultantId, consultantName: consultant?.name ?? "Konsultan", consultantTitle: consultant?.title ?? "",
    consultantReal: false, photoUrl: null, text: answer.text, createdAt: answer.createdAt,
  };
}

// Menggabungkan pertanyaan buatan pengguna (dari server) dengan pertanyaan contoh bawaan beserta jawaban konsultan sungguhan atasnya.
export function mergeQuestions(questions: QuestionDto[], seedAnswers: Record<string, AnswerDto[]>): ThreadQuestion[] {
  const seeded: ThreadQuestion[] = SEED_QUESTIONS.map((item) => ({
    id: item.id, title: item.title, body: item.body, category: item.category, askedBy: item.askedBy, createdAt: item.createdAt, mine: false, seed: true,
    answers: [...item.answers.map(seedAnswer), ...(seedAnswers[item.id] ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }));
  return [...questions.map((item) => ({ ...item, seed: false })), ...seeded].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function useCommunityData() {
  const { data, error, reload } = useApi<{ questions: QuestionDto[]; seedAnswers: Record<string, AnswerDto[]> }>("/api/community/questions");
  // Pertanyaan contoh tetap dapat dibaca walau server tidak terjangkau.
  const questions = useMemo(
    () => (data ? mergeQuestions(data.questions, data.seedAnswers) : error ? mergeQuestions([], {}) : null),
    [data, error],
  );
  return { questions, error, reload };
}

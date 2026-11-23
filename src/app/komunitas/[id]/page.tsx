import type { Metadata } from "next";
import { Suspense } from "react";

import { SEED_QUESTIONS } from "@/features/sinara/community";
import { QuestionThread } from "@/features/sinara/question-thread";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return SEED_QUESTIONS.map((question) => ({ id: question.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const question = SEED_QUESTIONS.find((item) => item.id === id);
  return question ? { title: question.title, description: question.body } : { title: "Pertanyaan komunitas" };
}

async function Thread({ params }: { params: Params }) {
  const { id } = await params;
  return <QuestionThread id={id} />;
}

export default function PertanyaanPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">Memuat pertanyaan...</p>}>
      <Thread params={params} />
    </Suspense>
  );
}

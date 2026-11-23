import { handle, requireUser } from "@/server/platform/http";
import { answersForSeed, createQuestion, listQuestions, questionSchema } from "@/server/platform/community";

// Pertanyaan buatan pengguna plus jawaban konsultan nyata atas pertanyaan contoh bawaan.
export async function GET(request: Request) {
  return handle(request, { access: "public" }, (context) => ({ questions: listQuestions(context.user), seedAnswers: answersForSeed() }));
}

export async function POST(request: Request) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(questionSchema);
    return { question: createQuestion(requireUser(context), input) };
  });
}

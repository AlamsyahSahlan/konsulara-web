import { handle, requireUser } from "@/server/platform/http";
import { answerSchema, createAnswer } from "@/server/platform/community";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "consultant", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(answerSchema);
    return { answer: createAnswer(requireUser(context), (await params).id, input) };
  });
}

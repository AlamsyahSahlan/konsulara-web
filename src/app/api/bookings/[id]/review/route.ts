import { handle, requireUser } from "@/server/platform/http";
import { createReview, reviewSchema } from "@/server/platform/reviews";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(request, { access: "user", mutate: true, status: 201 }, async (context) => {
    const input = await context.json(reviewSchema);
    return { review: createReview(requireUser(context), (await params).id, input) };
  });
}

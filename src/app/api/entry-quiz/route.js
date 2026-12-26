import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { pickEntryQuestions } from '@/lib/grading';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { AREA_IDS, getAreaName } from '@/lib/areas';

export async function POST(request) {
  return route(request, 'entryQuiz.start', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.entryStart,
      `entry:${user.id}`,
      'Too many quiz starts. Please wait a minute and try again.',
    );
    await parseJsonBody(request);

    const candidates = await prisma.quizQuestion.findMany({
      where: { topic: { status: 'PUBLISHED' } },
      orderBy: [{ topic: { sortOrder: 'asc' } }, { stableId: 'asc' }],
      select: {
        id: true,
        question: true,
        choices: true,
        topic: { select: { area: true, title: true } },
      },
    });

    const pool = candidates
      .filter((item) => AREA_IDS.includes(item.topic.area))
      .map((item) => ({ id: item.id, area: item.topic.area }));
    const picked = pickEntryQuestions(pool);
    if (picked.length === 0) {
      throw new ApiError(
        409,
        'QUIZ_NOT_READY',
        'The entry quiz is not ready yet because no published topics have questions.',
      );
    }

    const byId = new Map(candidates.map((item) => [item.id, item]));
    const attempt = await prisma.entryAttempt.create({
      data: { userId: user.id, questionIds: picked.map((item) => item.id), answers: [] },
      select: { id: true },
    });

    return jsonResponse(
      {
        attemptId: attempt.id,
        questions: picked.map((item) => {
          const question = byId.get(item.id);
          return {
            id: question.id,
            area: question.topic.area,
            areaName: getAreaName(question.topic.area),
            topicTitle: question.topic.title,
            question: question.question,
            choices: question.choices,
          };
        }),
      },
      { status: 201 },
    );
  });
}

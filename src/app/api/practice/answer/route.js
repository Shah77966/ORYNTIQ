import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { formatReviewDelay, scheduleReview } from '@/lib/practice';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { practiceAnswerSchema } from '@/lib/validation';

export async function POST(request) {
  return route(request, 'practice.answer', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.practice,
      `practice:${user.id}`,
      'Too many practice requests. Please wait a moment and try again.',
    );
    const body = validateBody(practiceAnswerSchema, await parseJsonBody(request));

    const question = await prisma.quizQuestion.findUnique({
      where: { id: body.questionId },
      select: {
        id: true,
        answer: true,
        explanation: true,
        topic: { select: { slug: true, title: true, status: true } },
      },
    });
    if (!question || (question.topic.status !== 'PUBLISHED' && user.role !== 'ADMIN')) {
      throw new ApiError(
        404,
        'QUESTION_NOT_FOUND',
        'We could not find that practice question.',
      );
    }

    const correct = body.choice === question.answer;
    const now = new Date();

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.practiceReview.findUnique({
        where: { userId_questionId: { userId: user.id, questionId: question.id } },
        select: { intervalIndex: true },
      });
      const schedule = scheduleReview(existing, correct, now);
      const review = await tx.practiceReview.upsert({
        where: { userId_questionId: { userId: user.id, questionId: question.id } },
        create: {
          userId: user.id,
          questionId: question.id,
          dueAt: schedule.dueAt,
          intervalIndex: schedule.intervalIndex,
          correctCount: correct ? 1 : 0,
          wrongCount: correct ? 0 : 1,
          lastReviewedAt: now,
        },
        update: {
          dueAt: schedule.dueAt,
          intervalIndex: schedule.intervalIndex,
          lastReviewedAt: now,
          ...(correct
            ? { correctCount: { increment: 1 } }
            : { wrongCount: { increment: 1 } }),
        },
      });
      await tx.user.update({ where: { id: user.id }, data: { lastActiveAt: now } });
      return review;
    });

    const publishedReview = {
      question: { topic: { status: 'PUBLISHED' } },
    };
    const [dueCount, totalReviewed] = await Promise.all([
      prisma.practiceReview.count({
        where: { userId: user.id, dueAt: { lte: new Date() }, ...publishedReview },
      }),
      prisma.practiceReview.count({
        where: { userId: user.id, ...publishedReview },
      }),
    ]);

    return jsonResponse({
      correct,
      correctAnswer: question.answer,
      explanation: question.explanation,
      topic: { slug: question.topic.slug, title: question.topic.title },
      nextReview: {
        dueAt: saved.dueAt,
        label: formatReviewDelay(saved.dueAt, now),
        intervalIndex: saved.intervalIndex,
      },
      stats: { dueCount, totalReviewed },
    });
  });
}

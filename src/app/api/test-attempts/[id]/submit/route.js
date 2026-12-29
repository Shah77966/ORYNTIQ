import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { PASS_PERCENT, gradeTopicTest } from '@/lib/grading';
import { scheduleReview } from '@/lib/practice';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { submitAnswersSchema } from '@/lib/validation';

export async function POST(request, { params }) {
  return route(request, 'testAttempt.submit', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.submit,
      `test-submit:${user.id}`,
      'Too many submissions. Please wait a minute and try again.',
    );
    const { id } = await params;
    if (typeof id !== 'string' || id.length === 0 || id.length > 100) {
      throw new ApiError(404, 'ATTEMPT_NOT_FOUND', 'We could not find that test attempt.');
    }
    const body = validateBody(submitAnswersSchema, await parseJsonBody(request));

    const attempt = await prisma.testAttempt.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        topicId: true,
        submittedAt: true,
        questionIds: true,
        topic: { select: { slug: true, title: true } },
      },
    });
    if (!attempt || attempt.userId !== user.id) {
      throw new ApiError(404, 'ATTEMPT_NOT_FOUND', 'We could not find that test attempt.');
    }
    if (attempt.submittedAt) {
      throw new ApiError(409, 'ALREADY_SUBMITTED', 'This test was already submitted.');
    }

    const served = new Set(attempt.questionIds);
    const answerMap = new Map();
    for (const answer of body.answers) {
      if (!served.has(answer.questionId)) continue;
      answerMap.set(answer.questionId, answer.choice === null ? -1 : answer.choice);
    }

    const questions = await prisma.quizQuestion.findMany({
      where: { id: { in: attempt.questionIds } },
      select: { id: true, question: true, choices: true, answer: true, explanation: true },
    });
    const questionById = new Map(questions.map((item) => [item.id, item]));
    const ordered = attempt.questionIds
      .map((questionId) => questionById.get(questionId))
      .filter(Boolean);
    if (ordered.length === 0) {
      throw new ApiError(409, 'QUIZ_UNAVAILABLE', 'The questions for this test are no longer available.');
    }

    const graded = gradeTopicTest({
      questions: ordered.map((item) => ({ id: item.id, answer: item.answer })),
      answers: answerMap,
    });
    const now = new Date();

    const progress = await prisma.$transaction(async (tx) => {
      const updated = await tx.testAttempt.updateMany({
        where: { id: attempt.id, submittedAt: null },
        data: {
          submittedAt: now,
          passed: graded.passed,
          score: graded.score,
          correctCount: graded.correctCount,
          totalCount: graded.totalCount,
          answers: attempt.questionIds.map((questionId) => answerMap.get(questionId) ?? -1),
          details: { results: graded.results },
        },
      });
      if (updated.count === 0) {
        throw new ApiError(409, 'ALREADY_SUBMITTED', 'This test was already submitted.');
      }

      const existing = await tx.topicProgress.findUnique({
        where: { userId_topicId: { userId: user.id, topicId: attempt.topicId } },
      });
      const bestScore = Math.max(existing?.bestScore ?? 0, graded.score);
      const completedAt = existing?.completedAt ?? (graded.passed ? now : null);
      const attemptsCount = (existing?.attempts ?? 0) + 1;
      const saved = await tx.topicProgress.upsert({
        where: { userId_topicId: { userId: user.id, topicId: attempt.topicId } },
        create: {
          userId: user.id,
          topicId: attempt.topicId,
          viewedAt: now,
          completedAt: graded.passed ? now : null,
          bestScore: graded.score,
          lastScore: graded.score,
          attempts: 1,
        },
        update: {
          viewedAt: existing?.viewedAt ?? now,
          completedAt,
          bestScore,
          lastScore: graded.score,
          attempts: { increment: 1 },
        },
      });

      const wrongSchedule = scheduleReview(null, false, now);
      for (const result of graded.results) {
        if (result.correct) continue;
        await tx.practiceReview.upsert({
          where: {
            userId_questionId: { userId: user.id, questionId: result.questionId },
          },
          create: {
            userId: user.id,
            questionId: result.questionId,
            dueAt: wrongSchedule.dueAt,
            intervalIndex: wrongSchedule.intervalIndex,
            wrongCount: 1,
            lastReviewedAt: now,
          },
          update: {
            dueAt: wrongSchedule.dueAt,
            intervalIndex: wrongSchedule.intervalIndex,
            wrongCount: { increment: 1 },
            lastReviewedAt: now,
          },
        });
      }

      await tx.user.update({ where: { id: user.id }, data: { lastActiveAt: now } });
      return {
        bestScore: saved.bestScore ?? bestScore,
        completed: completedAt !== null,
        attempts: attemptsCount,
      };
    });

    return jsonResponse({
      attemptId: attempt.id,
      topic: attempt.topic,
      score: graded.score,
      passed: graded.passed,
      passPercent: PASS_PERCENT,
      correctCount: graded.correctCount,
      totalCount: graded.totalCount,
      progress,
      results: ordered.map((item) => {
        const selected = answerMap.get(item.id) ?? -1;
        return {
          questionId: item.id,
          question: item.question,
          choices: item.choices,
          selected,
          correctAnswer: item.answer,
          correct: selected >= 0 && selected === item.answer,
          explanation: item.explanation,
        };
      }),
    });
  });
}

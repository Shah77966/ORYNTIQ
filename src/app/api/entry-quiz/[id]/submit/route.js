import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { getAreaName } from '@/lib/areas';
import { prisma } from '@/lib/db';
import { gradeEntryQuiz } from '@/lib/grading';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { submitAnswersSchema } from '@/lib/validation';

export async function POST(request, { params }) {
  return route(request, 'entryQuiz.submit', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.submit,
      `entry-submit:${user.id}`,
      'Too many submissions. Please wait a minute and try again.',
    );
    const { id } = await params;
    if (typeof id !== 'string' || id.length === 0 || id.length > 100) {
      throw new ApiError(404, 'ATTEMPT_NOT_FOUND', 'We could not find that quiz attempt.');
    }
    const body = validateBody(submitAnswersSchema, await parseJsonBody(request));

    const attempt = await prisma.entryAttempt.findUnique({
      where: { id },
      select: { id: true, userId: true, questionIds: true, submittedAt: true },
    });
    if (!attempt || attempt.userId !== user.id) {
      throw new ApiError(404, 'ATTEMPT_NOT_FOUND', 'We could not find that quiz attempt.');
    }
    if (attempt.submittedAt) {
      throw new ApiError(409, 'ALREADY_SUBMITTED', 'This quiz was already submitted.');
    }

    const answerMap = new Map();
    const served = new Set(attempt.questionIds);
    for (const answer of body.answers) {
      if (!served.has(answer.questionId)) continue;
      answerMap.set(answer.questionId, answer.choice === null ? -1 : answer.choice);
    }

    const questions = await prisma.quizQuestion.findMany({
      where: { id: { in: attempt.questionIds } },
      select: {
        id: true,
        question: true,
        choices: true,
        answer: true,
        explanation: true,
        topic: { select: { area: true } },
      },
    });
    const questionById = new Map(questions.map((item) => [item.id, item]));
    const ordered = attempt.questionIds
      .map((questionId) => questionById.get(questionId))
      .filter(Boolean);
    if (ordered.length === 0) {
      throw new ApiError(409, 'QUIZ_UNAVAILABLE', 'The questions for this quiz are no longer available.');
    }

    const [publishedTopics, passedProgress] = await Promise.all([
      prisma.topic.findMany({
        where: { status: 'PUBLISHED' },
        select: { slug: true, title: true, area: true },
      }),
      prisma.topicProgress.findMany({
        where: { userId: user.id, completedAt: { not: null } },
        select: { topic: { select: { slug: true } } },
      }),
    ]);
    const passedSlugs = passedProgress.map((item) => item.topic.slug);

    const graded = gradeEntryQuiz({
      questions: ordered.map((item) => ({
        id: item.id,
        answer: item.answer,
        area: item.topic.area,
      })),
      answers: answerMap,
      publishedTopics,
      passedSlugs,
    });

    const now = new Date();
    const updated = await prisma.entryAttempt.updateMany({
      where: { id: attempt.id, submittedAt: null },
      data: {
        submittedAt: now,
        score: graded.score,
        answers: attempt.questionIds.map((questionId) => answerMap.get(questionId) ?? -1),
        areas: graded.areas,
        strongAreas: graded.strongAreas,
        weakAreas: graded.weakAreas,
        recommendedSlug: graded.recommendedSlug,
      },
    });
    if (updated.count === 0) {
      throw new ApiError(409, 'ALREADY_SUBMITTED', 'This quiz was already submitted.');
    }
    await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: now } });

    const recommendedTopic = graded.recommendedSlug
      ? publishedTopics.find((topic) => topic.slug === graded.recommendedSlug) ?? null
      : null;

    return jsonResponse({
      attemptId: attempt.id,
      score: graded.score,
      correctCount: graded.correctCount,
      totalCount: graded.totalCount,
      areas: graded.areas,
      strongAreas: graded.strongAreas,
      weakAreas: graded.weakAreas,
      recommendedSlug: graded.recommendedSlug,
      recommendedTitle: recommendedTopic ? recommendedTopic.title : null,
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
          area: item.topic.area,
          areaName: getAreaName(item.topic.area),
        };
      }),
    });
  });
}

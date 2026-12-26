import { ApiError, assertRateLimit, jsonResponse, parseJsonBody, route } from '@/lib/api';
import { prisma } from '@/lib/db';
import { PASS_PERCENT, TOPIC_TEST_SIZE, chooseTopicTestQuestions } from '@/lib/grading';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { SLUG_PATTERN } from '@/lib/validation';

export async function POST(request, { params }) {
  return route(request, 'topicTest.start', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.testStart,
      `test-start:${user.id}`,
      'Too many test starts. Please wait a minute and try again.',
    );
    await parseJsonBody(request);

    const { slug } = await params;
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug) || slug.length > 80) {
      throw new ApiError(404, 'TOPIC_NOT_FOUND', 'We could not find that topic.');
    }
    const topic = await prisma.topic.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        questions: {
          orderBy: { stableId: 'asc' },
          select: { id: true, question: true, choices: true },
        },
      },
    });
    if (!topic || (topic.status !== 'PUBLISHED' && user.role !== 'ADMIN')) {
      throw new ApiError(404, 'TOPIC_NOT_FOUND', 'We could not find that topic.');
    }
    if (topic.questions.length < TOPIC_TEST_SIZE) {
      throw new ApiError(
        409,
        'NOT_ENOUGH_QUESTIONS',
        'This topic does not have enough test questions yet.',
      );
    }

    const lastAttempt = await prisma.testAttempt.findFirst({
      where: { userId: user.id, topicId: topic.id, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: { questionIds: true },
    });
    const questions = chooseTopicTestQuestions(topic.questions, lastAttempt?.questionIds ?? []);

    const attempt = await prisma.testAttempt.create({
      data: {
        userId: user.id,
        topicId: topic.id,
        questionIds: questions.map((question) => question.id),
        answers: [],
      },
      select: { id: true },
    });

    return jsonResponse(
      {
        attemptId: attempt.id,
        topic: { slug: topic.slug, title: topic.title },
        passPercent: PASS_PERCENT,
        totalQuestions: questions.length,
        questions: questions.map((question) => ({
          id: question.id,
          question: question.question,
          choices: question.choices,
        })),
      },
      { status: 201 },
    );
  });
}

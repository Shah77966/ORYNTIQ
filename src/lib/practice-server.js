import { prisma } from './db.js';
import { formatReviewDelay, prioritizePracticeQuestions } from './practice.js';

function questionPayload(question) {
  return {
    id: question.id,
    question: question.question,
    choices: question.choices,
    topic: {
      slug: question.topic.slug,
      title: question.topic.title,
    },
  };
}

export async function getPracticeNext(user, now = new Date()) {
  const publishedReview = {
    question: { topic: { status: 'PUBLISHED' } },
  };

  const [dueReview, dueCount, totalReviewed, startedProgress] = await Promise.all([
    prisma.practiceReview.findFirst({
      where: { userId: user.id, dueAt: { lte: now }, ...publishedReview },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
      select: {
        question: {
          select: {
            id: true,
            question: true,
            choices: true,
            topic: { select: { slug: true, title: true } },
          },
        },
      },
    }),
    prisma.practiceReview.count({
      where: { userId: user.id, dueAt: { lte: now }, ...publishedReview },
    }),
    prisma.practiceReview.count({
      where: { userId: user.id, ...publishedReview },
    }),
    prisma.topicProgress.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      select: { topicId: true },
    }),
  ]);

  const stats = { dueCount, totalReviewed };

  if (dueReview) {
    return {
      source: 'due',
      question: questionPayload(dueReview.question),
      stats,
    };
  }

  const unseenQuestions = await prisma.quizQuestion.findMany({
    where: {
      topic: { status: 'PUBLISHED' },
      practiceReviews: { none: { userId: user.id } },
    },
    select: {
      id: true,
      stableId: true,
      question: true,
      choices: true,
      topicId: true,
      topic: { select: { slug: true, title: true, sortOrder: true } },
    },
  });

  const nextQuestion =
    prioritizePracticeQuestions(
      unseenQuestions,
      startedProgress.map((item) => item.topicId),
    )[0] ?? null;

  if (nextQuestion) {
    return {
      source: 'new',
      question: questionPayload(nextQuestion),
      stats,
    };
  }

  const nextReview = await prisma.practiceReview.findFirst({
    where: { userId: user.id, ...publishedReview },
    orderBy: { dueAt: 'asc' },
    select: { dueAt: true },
  });

  return {
    source: 'none',
    question: null,
    stats,
    nextReview: nextReview
      ? {
          dueAt: nextReview.dueAt.toISOString(),
          label: formatReviewDelay(nextReview.dueAt, now),
        }
      : null,
  };
}

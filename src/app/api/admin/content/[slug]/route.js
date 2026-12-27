import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { adminLessonSchema, buildLessonContent } from '@/lib/content-schema';
import { topicOrder } from '@/lib/curriculum';
import { prisma } from '@/lib/db';
import { limiters } from '@/lib/rate-limit';
import { findPublishedDependents } from '@/lib/roadmap';
import { requireApiAdmin } from '@/lib/session';
import { SLUG_PATTERN } from '@/lib/validation';

function notFound() {
  return new ApiError(404, 'TOPIC_NOT_FOUND', 'We could not find that lesson.');
}

function sortSlugs(items) {
  return [...items].sort(
    (a, b) => topicOrder(a.slug) - topicOrder(b.slug) || a.slug.localeCompare(b.slug),
  );
}

export async function PUT(request, { params }) {
  return route(request, 'admin.content.update', async () => {
    const admin = await requireApiAdmin();
    assertRateLimit(
      limiters.adminWrite,
      `admin:${admin.id}`,
      'Too many admin actions. Please wait a moment and try again.',
    );

    const { slug } = await params;
    if (typeof slug !== 'string' || slug.length > 80 || !SLUG_PATTERN.test(slug)) {
      throw notFound();
    }
    const existing = await prisma.topic.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        status: true,
        publishedAt: true,
        prerequisites: {
          select: { prerequisite: { select: { slug: true, title: true, status: true } } },
        },
        questions: {
          orderBy: { stableId: 'asc' },
          select: {
            stableId: true,
            question: true,
            choices: true,
            answer: true,
            explanation: true,
          },
        },
      },
    });
    if (!existing) throw notFound();

    const raw = await parseJsonBody(request);
    const input =
      raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
    if (input.quiz === undefined) {
      input.quiz = existing.questions.map((question) => ({
        id: question.stableId,
        question: question.question,
        choices: Array.isArray(question.choices) ? question.choices : [],
        answer: question.answer,
        explanation: question.explanation,
      }));
    }
    const data = validateBody(adminLessonSchema, input);
    const nextStatus = data.status ?? existing.status;

    if (existing.status !== 'PUBLISHED' && nextStatus === 'PUBLISHED') {
      const blockers = sortSlugs(
        existing.prerequisites
          .map((item) => item.prerequisite)
          .filter((prerequisite) => prerequisite.status !== 'PUBLISHED'),
      );
      if (blockers.length > 0) {
        throw new ApiError(
          409,
          'PREREQUISITE_NOT_PUBLISHED',
          `Publish blocked: publish these prerequisites first: ${blockers
            .map((topic) => topic.title)
            .join(', ')}.`,
        );
      }
    }

    if (existing.status === 'PUBLISHED' && nextStatus === 'DRAFT') {
      const topics = await prisma.topic.findMany({
        select: {
          slug: true,
          title: true,
          status: true,
          prerequisites: { select: { prerequisite: { select: { slug: true } } } },
        },
      });
      const graph = topics.map((topic) => ({
        slug: topic.slug,
        title: topic.title,
        status: topic.status,
        prerequisites: topic.prerequisites.map((item) => item.prerequisite.slug),
      }));
      const dependents = findPublishedDependents(graph, slug);
      if (dependents.length > 0) {
        throw new ApiError(
          409,
          'TOPIC_HAS_DEPENDENTS',
          `Cannot unpublish while published topics still need this lesson: ${dependents
            .map((topic) => topic.title)
            .join(', ')}.`,
        );
      }
    }

    const now = new Date();
    const updated = await prisma.$transaction(
      async (tx) => {
        const topic = await tx.topic.update({
          where: { id: existing.id },
          data: {
            title: data.title,
            area: data.area,
            level: data.level,
            minutes: data.minutes,
            summary: data.summary,
            sortOrder: topicOrder(slug),
            content: buildLessonContent(data),
            status: nextStatus,
            publishedAt:
              nextStatus === 'PUBLISHED' ? existing.publishedAt ?? now : null,
          },
          select: {
            slug: true,
            title: true,
            status: true,
            publishedAt: true,
            updatedAt: true,
          },
        });

        const stableIds = data.quiz.map((question) => question.id);
        await tx.quizQuestion.deleteMany({
          where: { topicId: existing.id, stableId: { notIn: stableIds } },
        });
        for (const question of data.quiz) {
          const questionData = {
            question: question.question,
            choices: question.choices,
            answer: question.answer,
            explanation: question.explanation,
          };
          await tx.quizQuestion.upsert({
            where: { topicId_stableId: { topicId: existing.id, stableId: question.id } },
            update: questionData,
            create: { topicId: existing.id, stableId: question.id, ...questionData },
          });
        }
        return topic;
      },
      { timeout: 20000 },
    );

    return jsonResponse({
      topic: {
        slug: updated.slug,
        title: updated.title,
        status: updated.status,
        publishedAt: updated.publishedAt,
        updatedAt: updated.updatedAt,
        quizCount: data.quiz.length,
      },
    });
  });
}

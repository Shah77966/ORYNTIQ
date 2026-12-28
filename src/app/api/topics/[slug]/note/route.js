import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { SLUG_PATTERN, noteSchema } from '@/lib/validation';

export async function PUT(request, { params }) {
  return route(request, 'topics.note', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.studyTools,
      `study-tools:${user.id}`,
      'Too many study updates. Please wait a moment and try again.',
    );
    const body = validateBody(noteSchema, await parseJsonBody(request));

    const { slug } = await params;
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug) || slug.length > 80) {
      throw new ApiError(404, 'TOPIC_NOT_FOUND', 'We could not find that topic.');
    }
    const topic = await prisma.topic.findUnique({
      where: { slug },
      select: { id: true, status: true },
    });
    if (!topic || (topic.status !== 'PUBLISHED' && user.role !== 'ADMIN')) {
      throw new ApiError(404, 'TOPIC_NOT_FOUND', 'We could not find that topic.');
    }

    if (!body.body) {
      await prisma.lessonNote.deleteMany({ where: { userId: user.id, topicId: topic.id } });
      return jsonResponse({ note: null, updatedAt: null });
    }

    const note = await prisma.lessonNote.upsert({
      where: { userId_topicId: { userId: user.id, topicId: topic.id } },
      create: { userId: user.id, topicId: topic.id, body: body.body },
      update: { body: body.body },
      select: { body: true, updatedAt: true },
    });

    return jsonResponse({ note: note.body, updatedAt: note.updatedAt });
  });
}

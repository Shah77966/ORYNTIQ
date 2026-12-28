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
import { SLUG_PATTERN, bookmarkSchema } from '@/lib/validation';

export async function POST(request, { params }) {
  return route(request, 'topics.bookmark', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.studyTools,
      `study-tools:${user.id}`,
      'Too many study updates. Please wait a moment and try again.',
    );
    const body = validateBody(bookmarkSchema, await parseJsonBody(request));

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

    if (!body.bookmarked) {
      await prisma.bookmark.deleteMany({ where: { userId: user.id, topicId: topic.id } });
      return jsonResponse({ bookmarked: false, createdAt: null });
    }

    const bookmark = await prisma.bookmark.upsert({
      where: { userId_topicId: { userId: user.id, topicId: topic.id } },
      create: { userId: user.id, topicId: topic.id },
      update: {},
      select: { createdAt: true },
    });

    return jsonResponse({ bookmarked: true, createdAt: bookmark.createdAt });
  });
}

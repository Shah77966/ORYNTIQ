import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { VISUAL_SECTION_ID, describeLessonResume } from '@/lib/lesson-page';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { SLUG_PATTERN, lessonResumeSchema } from '@/lib/validation';

export async function PUT(request, { params }) {
  return route(request, 'topics.resume', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.lessonResume,
      `lesson-resume:${user.id}`,
      'Too many study updates. Please wait a moment and try again.',
    );
    const body = validateBody(lessonResumeSchema, await parseJsonBody(request));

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

    const now = new Date();
    const resumeData =
      body.mode === 'visual'
        ? {
            lastMode: 'visual',
            lastSection: VISUAL_SECTION_ID,
            lastVisualStep: body.visualStep,
            lastPositionAt: now,
          }
        : {
            lastMode: 'read',
            lastSection: body.section,
            lastPositionAt: now,
          };

    const saved = await prisma.topicProgress.upsert({
      where: { userId_topicId: { userId: user.id, topicId: topic.id } },
      create: { userId: user.id, topicId: topic.id, ...resumeData },
      update: resumeData,
    });

    return jsonResponse({ resume: describeLessonResume(saved) });
  });
}

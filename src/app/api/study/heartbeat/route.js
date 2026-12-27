import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { computeStreak, utcDay } from '@/lib/progress';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { heartbeatSchema } from '@/lib/validation';

export async function POST(request) {
  return route(request, 'study.heartbeat', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.study,
      `study:${user.id}`,
      'Too many study updates. Please wait a moment and try again.',
    );
    const body = validateBody(heartbeatSchema, await parseJsonBody(request));

    const topic = await prisma.topic.findUnique({
      where: { slug: body.slug },
      select: { id: true, status: true },
    });
    if (!topic || (topic.status !== 'PUBLISHED' && user.role !== 'ADMIN')) {
      throw new ApiError(404, 'TOPIC_NOT_FOUND', 'We could not find that topic.');
    }

    const now = new Date();
    const day = utcDay(now);

    const result = await prisma.$transaction(async (tx) => {
      const activity = await tx.studyActivity.upsert({
        where: { userId_topicId_day: { userId: user.id, topicId: topic.id, day } },
        create: { userId: user.id, topicId: topic.id, day, seconds: body.seconds },
        update: { seconds: { increment: body.seconds } },
      });

      const progress = await tx.topicProgress.findUnique({
        where: { userId_topicId: { userId: user.id, topicId: topic.id } },
        select: { viewedAt: true },
      });
      if (!progress) {
        await tx.topicProgress.create({
          data: { userId: user.id, topicId: topic.id, viewedAt: now },
        });
      } else if (!progress.viewedAt) {
        await tx.topicProgress.update({
          where: { userId_topicId: { userId: user.id, topicId: topic.id } },
          data: { viewedAt: now },
        });
      }

      await tx.user.update({ where: { id: user.id }, data: { lastActiveAt: now } });
      return { totalTodaySeconds: activity.seconds };
    });

    const days = await prisma.studyActivity.findMany({
      where: { userId: user.id },
      select: { day: true },
      distinct: ['day'],
    });

    return jsonResponse({
      ok: true,
      day,
      addedSeconds: body.seconds,
      totalTodaySeconds: result.totalTodaySeconds,
      streak: computeStreak(
        days.map((item) => item.day),
        now,
      ),
    });
  });
}

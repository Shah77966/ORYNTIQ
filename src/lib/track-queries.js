import { topicOrder } from './curriculum.js';
import { prisma } from './db.js';
import { computeTrackProgress, getTrackTopicSlugs, TRACKS } from './tracks.js';

export async function getTrackOverviews(userId) {
  const rows = await prisma.topic.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { sortOrder: 'asc' },
    select: {
      slug: true,
      title: true,
      area: true,
      level: true,
      minutes: true,
      summary: true,
      progress: {
        where: { userId },
        select: { bestScore: true, completedAt: true },
      },
    },
  });

  const ordered = [...rows].sort((a, b) => topicOrder(a.slug) - topicOrder(b.slug));
  const bySlug = new Map(ordered.map((row) => [row.slug, row]));
  const publishedSlugs = new Set(ordered.map((row) => row.slug));
  const completedSlugs = new Set(
    ordered.filter((row) => row.progress[0]?.completedAt).map((row) => row.slug),
  );

  return TRACKS.map((track) => {
    const slugs = getTrackTopicSlugs(track, publishedSlugs);
    const lessons = slugs
      .map((slug, index) => {
        const topic = bySlug.get(slug);
        if (!topic) return null;
        const saved = topic.progress[0] ?? null;
        return {
          slug: topic.slug,
          title: topic.title,
          area: topic.area,
          level: topic.level,
          minutes: topic.minutes,
          summary: topic.summary,
          position: index + 1,
          completed: Boolean(saved?.completedAt),
          bestScore: saved?.bestScore ?? null,
        };
      })
      .filter(Boolean);
    const progress = computeTrackProgress(track, { completedSlugs, publishedSlugs });
    const nextLesson = lessons.find((lesson) => !lesson.completed) ?? null;
    const totalMinutes = lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);

    return { ...track, lessons, progress, nextLesson, totalMinutes };
  });
}

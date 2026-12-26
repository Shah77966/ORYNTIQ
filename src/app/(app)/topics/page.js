import TopicsBrowser from '@/components/TopicsBrowser.jsx';
import { prisma } from '@/lib/db.js';
import { requireUser } from '@/lib/session.js';
import { topicOrder } from '@/lib/curriculum.js';

export const metadata = { title: 'Topics' };

export default async function TopicsPage() {
  await requireUser();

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
      _count: { select: { questions: true } },
      prerequisites: {
        select: {
          prerequisite: { select: { slug: true, title: true, status: true } },
        },
      },
    },
  });

  const topics = rows.map((row) => ({
    slug: row.slug,
    title: row.title,
    area: row.area,
    level: row.level,
    minutes: row.minutes,
    summary: row.summary,
    questionCount: row._count.questions,
    prerequisites: row.prerequisites
      .map((item) => item.prerequisite)
      .filter((item) => item.status === 'PUBLISHED')
      .sort((a, b) => topicOrder(a.slug) - topicOrder(b.slug))
      .map((item) => ({ slug: item.slug, title: item.title })),
  }));

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Library</p>
          <h1>Topics</h1>
          <p>
            Short, plain-language lessons that build on each other. Search by name or filter by
            area to find your next step.
          </p>
        </div>
      </header>

      <TopicsBrowser topics={topics} />
    </div>
  );
}

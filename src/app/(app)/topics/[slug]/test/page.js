import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopicTestRunner from '@/components/TopicTestRunner.jsx';
import { getAreaName } from '@/lib/areas.js';
import { prisma } from '@/lib/db.js';
import { requireUser } from '@/lib/session.js';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const topic = await prisma.topic.findUnique({
    where: { slug },
    select: { title: true, status: true },
  });
  if (!topic || topic.status !== 'PUBLISHED') return { title: 'Topic test' };
  return { title: `${topic.title} test` };
}

export default async function TopicTestPage({ params }) {
  const user = await requireUser();
  const { slug } = await params;

  const topic = await prisma.topic.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      area: true,
      status: true,
      _count: { select: { questions: true } },
      progress: {
        where: { userId: user.id },
        select: { bestScore: true, completedAt: true, attempts: true },
      },
    },
  });

  if (!topic) notFound();
  const isAdmin = user.role === 'ADMIN';
  if (topic.status !== 'PUBLISHED' && !isAdmin) notFound();

  const saved = topic.progress[0] ?? null;
  const progress = saved
    ? {
        bestScore: saved.bestScore,
        completed: saved.completedAt !== null,
        attempts: saved.attempts,
      }
    : null;

  return (
    <div className="stack">
      <header>
        <nav aria-label="Breadcrumb" className="row small muted">
          <Link href="/topics">Topics</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/topics/${topic.slug}`}>{topic.title}</Link>
          <span aria-hidden="true">/</span>
          <span>Test</span>
        </nav>
        <h1>{topic.title} test</h1>
        <p className="lead">
          Answer 5 questions from this topic. You need 80% to pass and mark the topic complete.
        </p>
        <div className="row" style={{ marginTop: '0.7rem' }}>
          <span className="badge badge-primary">{getAreaName(topic.area)}</span>
          {saved?.completedAt ? (
            <span className="badge badge-success">Completed</span>
          ) : (
            <span className="badge">Not completed yet</span>
          )}
          {saved?.bestScore !== null && saved?.bestScore !== undefined ? (
            <span className="badge">Best score {saved.bestScore}%</span>
          ) : null}
          {saved ? (
            <span className="badge">
              {saved.attempts} attempt{saved.attempts === 1 ? '' : 's'}
            </span>
          ) : null}
          {topic.status !== 'PUBLISHED' ? (
            <span className="badge badge-warning">Draft — admin preview</span>
          ) : null}
        </div>
      </header>

      <TopicTestRunner
        topic={{ slug: topic.slug, title: topic.title }}
        progress={progress}
        questionCount={topic._count.questions}
      />

      <div>
        <Link href={`/topics/${topic.slug}`} className="btn btn-secondary">
          Back to the lesson
        </Link>
      </div>
    </div>
  );
}

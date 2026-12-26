import Link from 'next/link';
import { IconBook, IconShield, IconTarget } from '@/components/icons.jsx';
import styles from './Dashboard.module.css';
import { getAreaName } from '@/lib/areas.js';
import { topicOrder } from '@/lib/curriculum.js';
import { prisma } from '@/lib/db.js';
import { requireUser } from '@/lib/session.js';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await requireUser();
  const [publishedTopics, latestEntry, testsTaken] = await Promise.all([
    prisma.topic.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        slug: true,
        title: true,
        area: true,
        summary: true,
        _count: { select: { questions: true } },
        progress: {
          where: { userId: user.id },
          select: { bestScore: true, attempts: true, completedAt: true },
        },
      },
    }),
    prisma.entryAttempt.findFirst({
      where: { userId: user.id, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: { submittedAt: true, score: true, recommendedSlug: true },
    }),
    prisma.testAttempt.count({ where: { userId: user.id, submittedAt: { not: null } } }),
  ]);

  const topics = [...publishedTopics].sort((a, b) => topicOrder(a.slug) - topicOrder(b.slug));
  const completedCount = topics.filter((topic) => topic.progress[0]?.completedAt).length;
  const completedPercent = topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  let recommended = latestEntry?.recommendedSlug
    ? topicBySlug.get(latestEntry.recommendedSlug) ?? null
    : null;
  let recommendedReason = 'your suggested next topic from the entry quiz';
  if (!recommended) {
    recommended = topics.find((topic) => !topic.progress[0]?.completedAt) ?? null;
    recommendedReason = latestEntry
      ? 'the next published topic you have not passed yet'
      : 'a good place to begin';
  }

  const firstName = (user.name || '').trim().split(/\s+/)[0];

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>{firstName ? `Welcome, ${firstName}` : 'Welcome back'}</h1>
          <p>Your learning snapshot. Pick up where you left off, or start with a short check.</p>
        </div>
        {topics.length > 0 ? (
          <Link href="/topics" className="btn btn-secondary">
            Browse topics
          </Link>
        ) : null}
      </header>

      {topics.length === 0 ? (
        <div className="card card-pad">
          <div className="empty-state">
            <span className="empty-icon">
              <IconBook size={26} />
            </span>
            <h2>No topics are published yet</h2>
            <p>
              Lessons appear here as soon as content is seeded. If you run this site yourself, run{' '}
              <code>npm run db:seed</code> and refresh this page.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <p className={styles.statLabel}>Completed topics</p>
              <p className={styles.statValue}>
                {completedCount} / {topics.length}
              </p>
              <p className={styles.statNote}>{completedPercent}% of published topics</p>
              <div
                className={`progress-track ${styles.statProgress}`}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completedPercent}
                aria-label="Completed topics"
              >
                <div className="progress-bar" style={{ width: `${completedPercent}%` }} />
              </div>
            </div>
            <div className={styles.stat}>
              <p className={styles.statLabel}>Topic tests</p>
              <p className={styles.statValue}>{testsTaken}</p>
              <p className={styles.statNote}>
                Submitted test attempt{testsTaken === 1 ? '' : 's'}
              </p>
            </div>
            <div className={styles.stat}>
              <p className={styles.statLabel}>Entry quiz</p>
              <p className={styles.statValue}>
                {latestEntry ? `${latestEntry.score ?? 0}%` : 'Not taken'}
              </p>
              <p className={styles.statNote}>
                {latestEntry
                  ? 'Your latest entry quiz score'
                  : 'A short check to find your starting point'}
              </p>
            </div>
          </div>

          <section className={`card card-pad ${styles.ctaCard}`} aria-labelledby="next-step-title">
            <span className={styles.ctaIcon} aria-hidden="true">
              <IconTarget size={26} />
            </span>
            <div className={styles.ctaBody}>
              <p className="eyebrow" style={{ marginBottom: '0.35rem' }}>
                Your next step
              </p>
              <h2 id="next-step-title" className={styles.ctaTitle}>
                {recommended
                  ? recommended.title
                  : latestEntry
                    ? 'You passed every published topic'
                    : 'Take the entry quiz'}
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                {recommended
                  ? `Suggested as ${recommendedReason}.`
                  : latestEntry
                    ? 'Retake the entry quiz any time, or keep practicing any topic.'
                    : 'Take the short entry quiz to see which areas are strong and where to start.'}
              </p>
            </div>
            <div className={styles.ctaActions}>
              {recommended ? (
                <Link href={`/topics/${recommended.slug}`} className="btn btn-primary">
                  Open lesson
                </Link>
              ) : null}
              {!latestEntry ? (
                <Link
                  href="/entry-quiz"
                  className={`btn ${recommended ? 'btn-secondary' : 'btn-primary'}`}
                >
                  Take entry quiz
                </Link>
              ) : (
                <Link href="/entry-quiz" className="btn btn-secondary">
                  Retake entry quiz
                </Link>
              )}
            </div>
          </section>

          <section className="card card-pad stack" aria-labelledby="topics-progress-title">
            <div className="row">
              <div className="spacer">
                <h2 id="topics-progress-title" style={{ margin: 0 }}>
                  Topics and progress
                </h2>
                <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
                  Best score is kept across attempts. Passing a topic test marks the topic
                  complete.
                </p>
              </div>
              <Link href="/topics" className="btn btn-secondary btn-sm">
                Search all topics
              </Link>
            </div>
            <ul className={styles.topicList}>
              {topics.map((topic) => {
                const saved = topic.progress[0] ?? null;
                const completed = Boolean(saved?.completedAt);
                return (
                  <li key={topic.id} className={styles.topicItem}>
                    <div className={styles.topicMain}>
                      <Link href={`/topics/${topic.slug}`} className={styles.topicTitle}>
                        {topic.title}
                      </Link>
                      <p className={styles.topicSummary}>{topic.summary}</p>
                      <div className={styles.topicMeta}>
                        <span className={styles.topicArea}>{getAreaName(topic.area)}</span>
                        {completed ? (
                          <span className="badge badge-success">Completed</span>
                        ) : saved ? (
                          <span className="badge badge-warning">Not passed yet</span>
                        ) : (
                          <span className="badge">Not started</span>
                        )}
                        {saved?.bestScore !== null && saved?.bestScore !== undefined ? (
                          <span className="badge">Best {saved.bestScore}%</span>
                        ) : null}
                        {saved?.attempts ? (
                          <span className={styles.topicAttempts}>
                            {saved.attempts} attempt{saved.attempts === 1 ? '' : 's'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className={styles.topicActions}>
                      <Link href={`/topics/${topic.slug}`} className="btn btn-secondary btn-sm">
                        Open lesson
                      </Link>
                      {topic._count.questions >= 5 ? (
                        <Link href={`/topics/${topic.slug}/test`} className="btn btn-primary btn-sm">
                          Take test
                        </Link>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {user.role === 'ADMIN' ? (
        <div className="card card-pad row">
          <span className="empty-icon">
            <IconShield size={24} />
          </span>
          <div className="spacer">
            <h3 style={{ margin: 0 }}>Admin access</h3>
            <p className="muted small" style={{ margin: 0 }}>
              You can manage learners and content from the admin area.
            </p>
          </div>
          <Link href="/admin" className="btn btn-secondary">
            Open admin
          </Link>
        </div>
      ) : null}
    </div>
  );
}

import Link from 'next/link';
import {
  IconBook,
  IconBookmark,
  IconChart,
  IconLayers,
  IconRefresh,
  IconShield,
  IconTarget,
} from '@/components/icons.jsx';
import styles from './Dashboard.module.css';
import { getAreaName } from '@/lib/areas.js';
import { topicOrder } from '@/lib/curriculum.js';
import { prisma } from '@/lib/db.js';
import { describeLessonResume } from '@/lib/lesson-page.js';
import {
  WEAK_TEST_PERCENT,
  computeStreak,
  computeWeakAreas,
  formatStudyTime,
  pickNextTopic,
} from '@/lib/progress.js';
import { requireUser } from '@/lib/session.js';

export const metadata = { title: 'Dashboard' };

const NEXT_STEP_REASONS = {
  'entry-quiz': 'Suggested from your last entry quiz.',
  'next-unpassed': 'The next published topic you have not passed yet.',
  'first-topic': 'A good place to begin.',
};

export default async function DashboardPage() {
  const user = await requireUser();
  const [
    publishedTopics,
    latestEntry,
    testsTaken,
    activityByDay,
    savedBookmarks,
    duePracticeCount,
  ] = await Promise.all([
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
          select: {
            bestScore: true,
            attempts: true,
            completedAt: true,
            lastMode: true,
            lastSection: true,
            lastVisualStep: true,
            lastPositionAt: true,
          },
        },
      },
    }),
    prisma.entryAttempt.findFirst({
      where: { userId: user.id, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: { submittedAt: true, score: true, recommendedSlug: true, weakAreas: true },
    }),
    prisma.testAttempt.count({ where: { userId: user.id, submittedAt: { not: null } } }),
    prisma.studyActivity.groupBy({
      by: ['day'],
      where: { userId: user.id },
      _sum: { seconds: true },
    }),
    prisma.bookmark.findMany({
      where: { userId: user.id, topic: { status: 'PUBLISHED' } },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        topic: {
          select: {
            slug: true,
            title: true,
            summary: true,
            area: true,
            minutes: true,
            notes: { where: { userId: user.id }, select: { updatedAt: true } },
          },
        },
      },
    }),
    prisma.practiceReview.count({
      where: {
        userId: user.id,
        dueAt: { lte: new Date() },
        question: { topic: { status: 'PUBLISHED' } },
      },
    }),
  ]);

  const topics = [...publishedTopics].sort((a, b) => topicOrder(a.slug) - topicOrder(b.slug));
  const completedCount = topics.filter((topic) => topic.progress[0]?.completedAt).length;
  const completedPercent = topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  const activityDays = activityByDay.map((item) => item.day);
  const totalSeconds = activityByDay.reduce((sum, item) => sum + (item._sum.seconds ?? 0), 0);
  const streak = computeStreak(activityDays);

  const weak = computeWeakAreas({
    topicScores: topics.map((topic) => ({
      area: topic.area,
      bestScore: topic.progress[0]?.bestScore ?? null,
    })),
    entryWeakAreas: latestEntry?.weakAreas ?? [],
  });

  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  const nextStep = pickNextTopic({
    publishedTopics: topics,
    completedSlugs: topics
      .filter((topic) => topic.progress[0]?.completedAt)
      .map((topic) => topic.slug),
    recommendedSlug: latestEntry?.recommendedSlug ?? null,
  });
  const recommended = nextStep ? topicBySlug.get(nextStep.slug) ?? null : null;
  const savedLessons = savedBookmarks.map((bookmark) => bookmark.topic);

  const continueLesson =
    topics
      .map((topic) => {
        const progress = topic.progress[0] ?? null;
        if (!progress || progress.completedAt) return null;
        const resume = describeLessonResume(progress);
        if (!resume) return null;
        return { topic, resume, lastPositionAt: progress.lastPositionAt };
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.lastPositionAt) - new Date(a.lastPositionAt))[0] ?? null;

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
              <p className={styles.statLabel}>Study streak</p>
              <p className={styles.statValue}>
                {streak} day{streak === 1 ? '' : 's'}
              </p>
              <p className={styles.statNote}>Total study time: {formatStudyTime(totalSeconds)}</p>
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

          {continueLesson ? (
            <section
              className={`card card-pad ${styles.ctaCard}`}
              aria-labelledby="continue-lesson-title"
            >
              <span className={styles.ctaIcon} aria-hidden="true">
                <IconBook size={26} />
              </span>
              <div className={styles.ctaBody}>
                <p className="eyebrow" style={{ marginBottom: '0.35rem' }}>
                  Pick up where you left off
                </p>
                <h2 id="continue-lesson-title" className={styles.ctaTitle}>
                  {continueLesson.topic.title}
                </h2>
                <p className="muted" style={{ margin: 0 }}>
                  You left off at <strong>{continueLesson.resume.label}</strong>.
                </p>
              </div>
              <div className={styles.ctaActions}>
                <Link
                  href={`/topics/${continueLesson.topic.slug}?resume=1`}
                  className="btn btn-primary"
                >
                  Continue lesson
                </Link>
              </div>
            </section>
          ) : null}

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
                  ? NEXT_STEP_REASONS[nextStep.reason] ?? 'Your next lesson.'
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

          <section className={`card card-pad ${styles.ctaCard}`} aria-labelledby="tracks-cta-title">
            <span className={styles.ctaIcon} aria-hidden="true">
              <IconLayers size={26} />
            </span>
            <div className={styles.ctaBody}>
              <p className="eyebrow" style={{ marginBottom: '0.35rem' }}>
                New here or want a plan?
              </p>
              <h2 id="tracks-cta-title" className={styles.ctaTitle}>
                Follow a guided track
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Start from zero, build with LLMs, or deploy AI safely. Each track shows what to
                learn first and the exact next lesson.
              </p>
            </div>
            <div className={styles.ctaActions}>
              <Link href="/tracks" className="btn btn-secondary">
                Browse tracks
              </Link>
            </div>
          </section>

          <section className={`card card-pad ${styles.ctaCard}`} aria-labelledby="practice-cta-title">
            <span className={styles.ctaIcon} aria-hidden="true">
              <IconRefresh size={26} />
            </span>
            <div className={styles.ctaBody}>
              <p className="eyebrow" style={{ marginBottom: '0.35rem' }}>
                Spaced review
              </p>
              <h2 id="practice-cta-title" className={styles.ctaTitle}>
                Practice and keep it fresh
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Answer mixed questions from across AI. Wrong answers come back in 10 minutes;
                correct answers return after 1, 3, 7, 14, then 30 days.
              </p>
            </div>
            <div className={styles.ctaActions}>
              {duePracticeCount > 0 ? (
                <span className="badge badge-warning">{duePracticeCount} due</span>
              ) : null}
              <Link href="/practice" className="btn btn-secondary">
                Start practice
              </Link>
            </div>
          </section>

          <section className="card card-pad stack" aria-labelledby="saved-lessons-title">
            <div className="row">
              <span className={styles.focusIcon} aria-hidden="true">
                <IconBookmark size={18} />
              </span>
              <div className="spacer">
                <h2 id="saved-lessons-title" style={{ margin: 0 }}>
                  Saved lessons
                </h2>
                <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
                  {savedLessons.length === 0
                    ? 'Bookmark any lesson to keep it here for later.'
                    : 'Lessons you bookmarked for later. Open one to keep going.'}
                </p>
              </div>
              {savedLessons.length > 0 ? (
                <span className="badge">{savedLessons.length} saved</span>
              ) : null}
            </div>

            {savedLessons.length > 0 ? (
              <ul className={styles.topicList}>
                {savedLessons.map((topic) => (
                  <li key={topic.slug} className={styles.topicItem}>
                    <div className={styles.topicMain}>
                      <Link href={`/topics/${topic.slug}`} className={styles.topicTitle}>
                        {topic.title}
                      </Link>
                      <p className={styles.topicSummary}>{topic.summary}</p>
                      <div className={styles.topicMeta}>
                        <span className={styles.topicArea}>{getAreaName(topic.area)}</span>
                        <span className="badge">{topic.minutes} min</span>
                        {topic.notes.length > 0 ? (
                          <span className="badge badge-accent">Has note</span>
                        ) : null}
                      </div>
                    </div>
                    <div className={styles.topicActions}>
                      <Link href={`/topics/${topic.slug}`} className="btn btn-secondary btn-sm">
                        Open lesson
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="card card-pad stack" aria-labelledby="weak-areas-title">
            <div className="row">
              <div className="spacer">
                <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <span className={styles.focusIcon} aria-hidden="true">
                    <IconChart size={18} />
                  </span>
                  <h2 id="weak-areas-title" style={{ margin: 0 }}>
                    Focus areas
                  </h2>
                </div>
                <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
                  {weak.source === 'tests'
                    ? `Areas where your best topic test scores average under ${WEAK_TEST_PERCENT}%.`
                    : weak.source === 'entry-quiz'
                      ? 'Areas to strengthen, based on your latest entry quiz.'
                      : 'Take the entry quiz or a topic test to see where to focus.'}
                </p>
              </div>
              <Link href="/entry-quiz" className="btn btn-secondary btn-sm">
                {latestEntry ? 'Retake entry quiz' : 'Take entry quiz'}
              </Link>
            </div>

            {weak.breakdown.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                {weak.source === 'tests'
                  ? `Nice work — no weak areas right now. Your topic test averages are at or above ${WEAK_TEST_PERCENT}%.`
                  : weak.source === 'entry-quiz'
                    ? 'All areas look strong on your entry quiz. Take topic tests to keep them sharp.'
                    : 'Nothing to focus on yet. A short quiz will point you to the right lessons.'}
              </p>
            ) : (
              <ul className={styles.focusList}>
                {weak.breakdown.map((item) => (
                  <li key={item.area} className={styles.focusItem}>
                    <div className={styles.focusHead}>
                      <strong>{item.name}</strong>
                      {item.average !== null ? (
                        <span className="badge badge-warning">Average {item.average}%</span>
                      ) : (
                        <span className="badge badge-warning">Needs work</span>
                      )}
                    </div>
                    {item.average !== null ? (
                      <div
                        className="progress-track"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(item.average)}
                        aria-label={`${item.name} average score`}
                      >
                        <div
                          className="progress-bar"
                          style={{ width: `${Math.min(100, Math.max(0, item.average))}%` }}
                        />
                      </div>
                    ) : null}
                    {item.topics > 0 ? (
                      <span className={styles.focusNote}>
                        Based on {item.topics} topic test{item.topics === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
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

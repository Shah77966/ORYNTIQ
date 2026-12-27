import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import RoadmapOwnerControls from '@/components/RoadmapOwnerControls.jsx';
import { IconCheck, IconMap } from '@/components/icons.jsx';
import styles from '@/components/Roadmap.module.css';
import { prisma } from '@/lib/db.js';
import { getRoadmapDetail } from '@/lib/queries.js';
import { getCurrentUser } from '@/lib/session.js';

const LEVEL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

function isValidId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 100;
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  if (!isValidId(id)) return { title: 'Roadmap' };
  const roadmap = await prisma.roadmap.findUnique({
    where: { id },
    select: { title: true, description: true, isPublic: true },
  });
  if (!roadmap || !roadmap.isPublic) return { title: 'Roadmap' };
  return { title: roadmap.title, description: roadmap.description };
}

export default async function RoadmapDetailPage({ params }) {
  const { id } = await params;
  if (!isValidId(id)) notFound();

  const user = await getCurrentUser();
  const result = await getRoadmapDetail(id, user);
  if (result.status === 'not_found' || result.status === 'forbidden') notFound();
  if (result.status === 'unauthenticated') {
    redirect(`/signin?next=${encodeURIComponent(`/roadmaps/${id}`)}`);
  }

  const roadmap = result.roadmap;
  const isOwner = roadmap.isOwner;
  const progress = roadmap.progress;
  const totalMinutes = roadmap.items.reduce((sum, item) => sum + (item.minutes ?? 0), 0);
  const nextItem = progress?.nextSlug
    ? roadmap.items.find((item) => item.slug === progress.nextSlug) ?? null
    : null;

  return (
    <div className="stack">
      <header>
        <nav aria-label="Breadcrumb" className="row small muted">
          <Link href={user ? '/roadmaps' : '/'}>{user ? 'Roadmaps' : 'Home'}</Link>
          <span aria-hidden="true">/</span>
          <span>{isOwner ? 'Your roadmap' : 'Shared roadmap'}</span>
        </nav>
      </header>

      <section className={styles.hero} aria-labelledby="roadmap-title">
        <div>
          <p className="eyebrow">{isOwner ? 'Roadmap' : 'Shared roadmap'}</p>
          <h1 id="roadmap-title" className={styles.heroTitle}>
            {roadmap.title}
          </h1>
          <p className={styles.heroDescription}>{roadmap.description}</p>
        </div>

        <div className={styles.heroMeta}>
          <span className="badge badge-primary">
            <IconMap size={14} />
            {roadmap.items.length} lesson{roadmap.items.length === 1 ? '' : 's'}
          </span>
          <span className="badge">About {totalMinutes} min</span>
          {isOwner ? (
            roadmap.isPublic ? (
              <span className="badge badge-success">Public link</span>
            ) : (
              <span className="badge">Private</span>
            )
          ) : (
            <span className="badge badge-accent">Shared with you</span>
          )}
          {isOwner && progress?.done ? (
            <span className="badge badge-success">Completed</span>
          ) : null}
        </div>

        {isOwner && progress ? (
          <div className="stack" style={{ gap: '0.4rem' }}>
            <div className={styles.progressRow}>
              <span className="small">
                <strong>{progress.completed}</strong> of {progress.total} lessons complete (
                {progress.percent}%)
              </span>
              {progress.done ? (
                <span className="badge badge-success">All done</span>
              ) : nextItem ? (
                <span className="small muted">Next up: {nextItem.title}</span>
              ) : null}
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
              aria-label="Roadmap progress"
            >
              <div className="progress-bar" style={{ width: `${progress.percent}%` }} />
            </div>
          </div>
        ) : null}

        {isOwner ? (
          <RoadmapOwnerControls roadmapId={roadmap.id} initialPublic={roadmap.isPublic} />
        ) : null}

        {!user ? (
          <div className="alert alert-info" role="note">
            <div className="stack" style={{ gap: '0.5rem' }}>
              <p>
                This roadmap was shared as a public link. Sign in to follow it and track your
                progress.
              </p>
              <div className={styles.actions}>
                <Link
                  href={`/signin?next=${encodeURIComponent(`/roadmaps/${roadmap.id}`)}`}
                  className="btn btn-primary btn-sm"
                >
                  Sign in
                </Link>
                <Link href="/signup" className="btn btn-secondary btn-sm">
                  Create an account
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        {user && !isOwner ? (
          <p className={styles.note} style={{ margin: 0 }}>
            You are viewing a shared roadmap. Progress is tracked only for its owner.
          </p>
        ) : null}
      </section>

      <section className="stack" aria-labelledby="roadmap-lessons-title">
        <div className="row">
          <h2 id="roadmap-lessons-title" style={{ margin: 0 }}>
            Lessons in order
          </h2>
          <span className="badge">{roadmap.items.length}</span>
        </div>

        {roadmap.items.length === 0 ? (
          <div className="card card-pad">
            <div className="empty-state">
              <h2>This roadmap has no lessons</h2>
              <p>Try building a new roadmap from a goal.</p>
            </div>
          </div>
        ) : (
          <ol className={styles.itemList}>
            {roadmap.items.map((item, index) => {
              const isDone = item.completed;
              const isNext = progress?.nextSlug === item.slug;
              return (
                <li
                  key={item.topicId}
                  className={`${styles.item} ${isDone ? styles.itemDone : ''} ${
                    isNext ? styles.itemNext : ''
                  }`}
                >
                  <span className={styles.itemNumber} aria-hidden="true">
                    {isDone ? <IconCheck size={16} /> : index + 1}
                  </span>
                  <div className={styles.itemBody}>
                    <Link href={`/topics/${item.slug}`} className={styles.itemTitle}>
                      {item.title}
                    </Link>
                    <p className={styles.itemSummary}>{item.summary}</p>
                    <div className={styles.itemMeta}>
                      <span className="badge badge-primary">{item.areaName}</span>
                      <span className="badge">{LEVEL_LABELS[item.level] ?? item.level}</span>
                      <span className="badge">{item.minutes} min</span>
                      {isDone ? (
                        <span className="badge badge-success">Completed</span>
                      ) : isNext ? (
                        <span className="badge badge-warning">Next up</span>
                      ) : null}
                    </div>
                  </div>
                  <div className={styles.itemSide}>
                    <Link href={`/topics/${item.slug}`} className="btn btn-secondary btn-sm">
                      Open lesson
                    </Link>
                    {isOwner && item.status === 'PUBLISHED' ? (
                      <Link href={`/topics/${item.slug}/test`} className="btn btn-primary btn-sm">
                        Take test
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div>
        <Link href={user ? '/roadmaps' : '/'} className="btn btn-secondary">
          {user ? 'All roadmaps' : 'Back to home'}
        </Link>
      </div>
    </div>
  );
}

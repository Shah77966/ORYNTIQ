import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconLayers,
} from '@/components/icons.jsx';
import styles from '@/components/Tracks.module.css';
import { getAreaName } from '@/lib/areas.js';
import { requireUser } from '@/lib/session.js';
import { getTrackOverviews } from '@/lib/track-queries.js';
import { getTrack } from '@/lib/tracks.js';

const LEVEL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export async function generateMetadata({ params }) {
  const { id } = await params;
  const track = getTrack(id);
  if (!track) return { title: 'Track' };
  return { title: track.title, description: track.description };
}

export default async function TrackPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const tracks = await getTrackOverviews(user.id);
  const track = tracks.find((item) => item.id === id);
  if (!track) notFound();

  const started = track.progress.completedCount > 0;
  const nextLabel = started ? 'Continue track' : 'Start track';

  return (
    <div className="stack">
      <header>
        <nav className={styles.trackTop} aria-label="Breadcrumb">
          <Link href="/tracks" className="small">
            All guided tracks
          </Link>
          <span aria-hidden="true">/</span>
          <span className="small muted">Guided track</span>
        </nav>
        <p className="eyebrow" style={{ marginTop: '0.6rem' }}>
          <IconLayers size={14} /> Guided track
        </p>
        <h1>{track.title}</h1>
        <p className="lead">{track.tagline}</p>
        <p className="muted">{track.description}</p>
        <div className={styles.lessonMeta}>
          <span className="badge badge-primary">{track.progress.total} lessons</span>
          <span className="badge">
            <IconClock size={14} /> {track.totalMinutes} min total
          </span>
          <span className="badge">
            {track.progress.completedCount} of {track.progress.total} complete
          </span>
          {track.progress.done ? (
            <span className="badge badge-success">
              <IconCheck size={14} /> Track complete
            </span>
          ) : null}
        </div>
      </header>

      <div className={styles.trackOverview}>
        <section className="card card-pad stack" aria-labelledby="track-lessons-title">
          <div className="row">
            <div className="spacer">
              <h2 id="track-lessons-title" style={{ margin: 0 }}>
                Track lessons
              </h2>
              <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
                Follow them in order. Your progress updates automatically when you pass a topic test.
              </p>
            </div>
            <span className="badge">{track.lessons.length} lessons</span>
          </div>
          <ol className={styles.lessonList}>
            {track.lessons.map((lesson) => {
              const isNext = track.nextLesson?.slug === lesson.slug;
              return (
                <li key={lesson.slug} className={styles.lessonItem}>
                  <span
                    className={`${styles.lessonNumber} ${
                      lesson.completed ? styles.lessonNumberDone : ''
                    }`}
                    aria-hidden="true"
                  >
                    {lesson.completed ? <IconCheck size={16} /> : lesson.position}
                  </span>
                  <div className={styles.lessonMain}>
                    <Link href={`/topics/${lesson.slug}`} className={styles.lessonTitle}>
                      {lesson.position}. {lesson.title}
                    </Link>
                    <p className={styles.lessonSummary}>{lesson.summary}</p>
                    <div className={styles.lessonMeta}>
                      <span className="badge">{getAreaName(lesson.area)}</span>
                      <span className="badge badge-accent">
                        {LEVEL_LABELS[lesson.level] ?? lesson.level}
                      </span>
                      <span className="badge">
                        <IconClock size={13} /> {lesson.minutes} min
                      </span>
                      {lesson.completed ? (
                        <span className="badge badge-success">
                          Completed{lesson.bestScore !== null ? ` · ${lesson.bestScore}%` : ''}
                        </span>
                      ) : isNext ? (
                        <span className="badge badge-primary">Next up</span>
                      ) : null}
                    </div>
                  </div>
                  <div className={styles.lessonActions}>
                    <Link
                      href={`/topics/${lesson.slug}`}
                      className={`btn btn-sm ${isNext ? 'btn-primary' : 'btn-secondary'}`}
                      aria-label={`Open lesson: ${lesson.title}`}
                    >
                      Open lesson
                      <IconArrowRight size={15} />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className={styles.trackSide} aria-label="Track details">
          <section className="stack" aria-labelledby="track-progress-title">
            <h2 id="track-progress-title">Your progress</h2>
            <div
              className="progress-track"
              role="progressbar"
              aria-label={`${track.title} track progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={track.progress.percent}
            >
              <div
                className="progress-bar"
                style={{ width: `${track.progress.percent}%` }}
              />
            </div>
            <p className="muted small" style={{ margin: 0 }}>
              {track.progress.completedCount} of {track.progress.total} lessons complete (
              {track.progress.percent}%)
            </p>
            {track.nextLesson ? (
              <Link
                href={`/topics/${track.nextLesson.slug}`}
                className="btn btn-primary btn-sm btn-block"
              >
                {nextLabel}
                <IconArrowRight size={15} />
              </Link>
            ) : (
              <span className="badge badge-success">All lessons complete</span>
            )}
          </section>

          <section className="stack" aria-labelledby="track-outcomes-title">
            <h2 id="track-outcomes-title">What you will learn</h2>
            <ul className={styles.trackOutcomeList}>
              {track.outcomes.map((outcome) => (
                <li key={outcome}>{outcome}</li>
              ))}
            </ul>
          </section>

          <p className={styles.beforeNote}>
            <strong>Before you start:</strong> {track.before}
          </p>

          <Link href="/tracks" className="btn btn-secondary btn-sm btn-block">
            <IconArrowLeft size={15} />
            Back to all tracks
          </Link>
        </aside>
      </div>
    </div>
  );
}

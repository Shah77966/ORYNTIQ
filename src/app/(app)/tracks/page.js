import Link from 'next/link';
import { IconArrowRight, IconCheck, IconClock, IconLayers } from '@/components/icons.jsx';
import styles from '@/components/Tracks.module.css';
import { requireUser } from '@/lib/session.js';
import { getTrackOverviews } from '@/lib/track-queries.js';

export const metadata = { title: 'Guided tracks' };

export default async function TracksPage() {
  const user = await requireUser();
  const tracks = await getTrackOverviews(user.id);

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Guided learning</p>
          <h1>Guided tracks</h1>
          <p>
            Follow a short, ordered path built for a clear goal. Each track shows what you will
            learn, what to know first and exactly which lesson comes next.
          </p>
        </div>
        <Link href="/topics" className="btn btn-secondary">
          Browse all topics
        </Link>
      </header>

      {tracks.length === 0 ? (
        <div className="card card-pad">
          <div className="empty-state">
            <span className="empty-icon">
              <IconLayers size={26} />
            </span>
            <h2>No tracks are ready yet</h2>
            <p>Guided tracks appear when their lessons are published. Check back after seeding.</p>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.trackGrid}>
            {tracks.map((track) => {
              const started = track.progress.completedCount > 0;
              const nextLabel = started ? 'Continue track' : 'Start track';
              return (
                <article
                  key={track.id}
                  className={styles.trackCard}
                  aria-labelledby={`track-${track.id}-title`}
                >
                  <div className={styles.trackTop}>
                    <span className="badge badge-primary">
                      <IconLayers size={14} />
                      Guided track
                    </span>
                    {track.progress.done ? (
                      <span className="badge badge-success">
                        <IconCheck size={14} />
                        Complete
                      </span>
                    ) : null}
                  </div>
                  <h2 id={`track-${track.id}-title`} className={styles.trackTitle}>
                    <Link href={`/tracks/${track.id}`}>{track.title}</Link>
                  </h2>
                  <p className={styles.trackTagline}>{track.tagline}</p>
                  <p className={styles.trackDescription}>{track.description}</p>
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
                  <div className={styles.trackProgressMeta}>
                    <span>
                      {track.progress.completedCount} of {track.progress.total} lessons complete
                    </span>
                    <span>
                      <IconClock size={14} /> {track.totalMinutes} min total
                    </span>
                  </div>
                  <div className={styles.trackActions}>
                    {track.nextLesson ? (
                      <Link
                        href={`/topics/${track.nextLesson.slug}`}
                        className="btn btn-primary btn-sm"
                        aria-label={`${nextLabel}: ${track.title}`}
                      >
                        {nextLabel}
                        <IconArrowRight size={15} />
                      </Link>
                    ) : (
                      <Link
                        href={`/tracks/${track.id}`}
                        className="btn btn-primary btn-sm"
                        aria-label={`Review track: ${track.title}`}
                      >
                        Review track
                      </Link>
                    )}
                    <Link
                      href={`/tracks/${track.id}`}
                      className="btn btn-secondary btn-sm"
                      aria-label={`View all lessons: ${track.title}`}
                    >
                      View all lessons
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="card card-pad row" aria-label="Prefer to explore?">
            <span className="empty-icon">
              <IconLayers size={24} />
            </span>
            <div className="spacer">
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Prefer to explore on your own?</h2>
              <p className="muted small" style={{ margin: 0 }}>
                Search every lesson by name, area or level in the full topic library.
              </p>
            </div>
            <Link href="/topics" className="btn btn-secondary">
              Open the library
            </Link>
          </section>
        </>
      )}
    </div>
  );
}

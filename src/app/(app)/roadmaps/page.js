import Link from 'next/link';
import RoadmapCreateForm from '@/components/RoadmapCreateForm.jsx';
import { IconMap } from '@/components/icons.jsx';
import styles from '@/components/Roadmap.module.css';
import { getGoalOptions, getUserRoadmaps } from '@/lib/queries.js';
import { requireUser } from '@/lib/session.js';

export const metadata = { title: 'Roadmaps' };

export default async function RoadmapsPage() {
  const user = await requireUser();
  const [roadmaps, goalOptions] = await Promise.all([
    getUserRoadmaps(user.id),
    getGoalOptions(),
  ]);
  const { goals, errors } = goalOptions;

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Roadmaps</p>
          <h1>Roadmaps</h1>
          <p>
            Pick a goal and get an ordered path of lessons, prerequisites included. Share a roadmap
            with a public link when you want to.
          </p>
        </div>
      </header>

      <section className="card card-pad stack" aria-labelledby="build-roadmap-title">
        <div>
          <h2 id="build-roadmap-title" style={{ margin: 0 }}>
            Build a roadmap from a goal
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            A roadmap lists the goal topics plus every prerequisite in a safe learning order.
          </p>
        </div>
        {errors.length > 0 ? (
          <div className="alert alert-error" role="alert">
            <p>
              The goals file could not be loaded. Ask an admin to check{' '}
              <code>content/goals.json</code>.
            </p>
          </div>
        ) : goals.length === 0 ? (
          <div className="alert alert-warning" role="status">
            <p>No goals are available yet.</p>
          </div>
        ) : (
          <RoadmapCreateForm goals={goals} />
        )}
      </section>

      <section className="stack" aria-labelledby="your-roadmaps-title">
        <div className="row">
          <h2 id="your-roadmaps-title" style={{ margin: 0 }}>
            Your roadmaps
          </h2>
          <span className="badge">{roadmaps.length}</span>
        </div>

        {roadmaps.length === 0 ? (
          <div className="card card-pad">
            <div className="empty-state">
              <span className="empty-icon">
                <IconMap size={26} />
              </span>
              <h2>No roadmaps yet</h2>
              <p>Choose a goal above and build your first roadmap.</p>
            </div>
          </div>
        ) : (
          <ul className={styles.roadmapList}>
            {roadmaps.map((roadmap) => {
              const nextItem =
                roadmap.items.find((item) => item.slug === roadmap.progress?.nextSlug) ?? null;
              return (
                <li key={roadmap.id} className={styles.roadmapCard}>
                  <div className={styles.roadmapHeader}>
                    <div>
                      <Link href={`/roadmaps/${roadmap.id}`} className={styles.roadmapTitle}>
                        {roadmap.title}
                      </Link>
                      <p className={styles.roadmapDescription}>{roadmap.description}</p>
                    </div>
                    <div className={styles.roadmapMeta}>
                      {roadmap.isPublic ? (
                        <span className="badge badge-success">Public link</span>
                      ) : (
                        <span className="badge">Private</span>
                      )}
                      <span className="badge">
                        {roadmap.items.length} lesson{roadmap.items.length === 1 ? '' : 's'}
                      </span>
                      {roadmap.progress?.done ? (
                        <span className="badge badge-accent">Completed</span>
                      ) : null}
                    </div>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={roadmap.progress?.percent ?? 0}
                    aria-label={`${roadmap.title} progress`}
                  >
                    <div
                      className="progress-bar"
                      style={{ width: `${roadmap.progress?.percent ?? 0}%` }}
                    />
                  </div>
                  <div className={styles.roadmapFooter}>
                    <span className="muted small">
                      {roadmap.progress?.completed ?? 0} of {roadmap.progress?.total ?? roadmap.items.length}{' '}
                      lessons complete ({roadmap.progress?.percent ?? 0}%)
                    </span>
                    {nextItem ? (
                      <span className="small">
                        Next up: <strong>{nextItem.title}</strong>
                      </span>
                    ) : (
                      <span className="badge badge-success">All lessons complete</span>
                    )}
                    <div className="spacer" />
                    <Link href={`/roadmaps/${roadmap.id}`} className="btn btn-secondary btn-sm">
                      Open roadmap
                    </Link>
                    {nextItem ? (
                      <Link href={`/topics/${nextItem.slug}`} className="btn btn-primary btn-sm">
                        Start next lesson
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

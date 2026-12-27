import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminNav from '@/components/AdminNav.jsx';
import LearnerDisableControl from '@/components/LearnerDisableControl.jsx';
import styles from '@/components/Admin.module.css';
import { getLearnerDetail } from '@/lib/admin-queries.js';
import { getAreaName } from '@/lib/areas.js';
import { formatDate, formatDateTime } from '@/lib/dates.js';
import { WEAK_TEST_PERCENT, formatStudyTime } from '@/lib/progress.js';
import { requireAdmin } from '@/lib/session.js';

export const metadata = { title: 'Learner — Admin' };

function areaList(areas) {
  if (!Array.isArray(areas) || areas.length === 0) return '—';
  return [...new Set(areas)].map((area) => getAreaName(area)).join(', ');
}

export default async function AdminLearnerDetailPage({ params }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const detail = await getLearnerDetail(id);
  if (!detail) notFound();

  const displayName = detail.user.name || detail.user.email;
  const isSelf = detail.user.id === admin.id;
  const completedPercent =
    detail.summary.publishedCount > 0
      ? Math.round((detail.summary.completedCount / detail.summary.publishedCount) * 100)
      : 0;
  const topicTitleBySlug = new Map(detail.topics.map((topic) => [topic.slug, topic.title]));

  return (
    <div className="stack">
      <nav aria-label="Breadcrumb" className="row small muted">
        <Link href="/admin/learners">Learners</Link>
        <span aria-hidden="true">/</span>
        <span>{displayName}</span>
      </nav>

      <AdminNav active="learners" />

      <header className={styles.profileHeader}>
        <div>
          <p className="eyebrow">
            {detail.user.role === 'ADMIN' ? 'Admin account' : 'Learner account'}
          </p>
          <h1>{displayName}</h1>
          <p>{detail.user.email}</p>
          <div className={styles.tagRow} style={{ marginTop: '0.6rem' }}>
            <span
              className={`badge ${detail.user.role === 'ADMIN' ? 'badge-primary' : ''}`}
            >
              {detail.user.role === 'ADMIN' ? 'Admin' : 'Learner'}
            </span>
            {detail.user.disabled ? (
              <span className="badge badge-danger">Disabled</span>
            ) : (
              <span className="badge badge-success">Active</span>
            )}
            <span className="badge">Joined {formatDate(detail.user.createdAt)}</span>
            <span className="badge">
              Last active{' '}
              {detail.user.lastActiveAt ? formatDateTime(detail.user.lastActiveAt) : 'never'}
            </span>
          </div>
        </div>
        {isSelf ? (
          <span className="badge">This is your account</span>
        ) : (
          <LearnerDisableControl
            userId={detail.user.id}
            initialDisabled={detail.user.disabled}
          />
        )}
      </header>

      {detail.user.disabled ? (
        <div className="alert alert-warning" role="status">
          <p>
            This account is disabled. Existing sessions were ended and the account cannot sign
            in until you re-enable it.
          </p>
        </div>
      ) : null}

      <div className={styles.stats} aria-label="Learner summary">
        <div className={styles.stat}>
          <p className={styles.statLabel}>Completed topics</p>
          <p className={styles.statValue}>
            {detail.summary.completedCount} / {detail.summary.publishedCount}
          </p>
          <p className={styles.statNote}>{completedPercent}% of published topics</p>
          <div
            className="progress-track"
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
          <p className={styles.statValue}>{detail.summary.testAttemptCount}</p>
          <p className={styles.statNote}>Submitted test attempts</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Entry quiz</p>
          <p className={styles.statValue}>
            {detail.summary.entryScore !== null ? `${detail.summary.entryScore}%` : 'Not taken'}
          </p>
          <p className={styles.statNote}>
            {detail.summary.entryScore !== null
              ? 'Latest entry quiz score'
              : 'No entry quiz submitted yet'}
          </p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Study time</p>
          <p className={styles.statValue}>{formatStudyTime(detail.summary.totalSeconds)}</p>
          <p className={styles.statNote}>
            {detail.summary.streak} day{detail.summary.streak === 1 ? '' : 's'} streak ·{' '}
            {detail.summary.activeDayCount} active day
            {detail.summary.activeDayCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Roadmaps</p>
          <p className={styles.statValue}>{detail.summary.roadmapCount}</p>
          <p className={styles.statNote}>Built by this account</p>
        </div>
      </div>

      <div className={styles.twoCol}>
        <section className="card card-pad stack" aria-labelledby="learner-focus-title">
          <div>
            <h2 id="learner-focus-title" style={{ margin: 0, fontSize: '1.15rem' }}>
              Weak areas
            </h2>
            <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
              {detail.weak.source === 'tests'
                ? `Areas where best topic test scores average under ${WEAK_TEST_PERCENT}%.`
                : detail.weak.source === 'entry-quiz'
                  ? 'Areas to strengthen, based on the latest entry quiz.'
                  : 'Take the entry quiz or a topic test to see weak areas.'}
            </p>
          </div>
          {detail.weak.breakdown.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              {detail.weak.source === 'tests'
                ? `No weak areas right now — topic test averages are at or above ${WEAK_TEST_PERCENT}%.`
                : detail.weak.source === 'entry-quiz'
                  ? 'No weak areas were reported by the entry quiz.'
                  : 'No entry quiz or topic test scores yet.'}
            </p>
          ) : (
            <ul className={styles.focusList}>
              {detail.weak.breakdown.map((item) => (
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
                    <span className="muted small">
                      Based on {item.topics} topic test{item.topics === 1 ? '' : 's'}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card card-pad stack" aria-labelledby="learner-areas-title">
          <div>
            <h2 id="learner-areas-title" style={{ margin: 0, fontSize: '1.15rem' }}>
              Area averages
            </h2>
            <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
              Average of best topic test scores per area with attempts.
            </p>
          </div>
          {detail.areaScores.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No topic tests submitted yet.
            </p>
          ) : (
            <ul className={styles.focusList}>
              {detail.areaScores.map((item) => (
                <li key={item.area} className={styles.focusItem}>
                  <div className={styles.focusHead}>
                    <strong>{item.name}</strong>
                    <span className="badge">Average {item.average}%</span>
                  </div>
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
                  <span className="muted small">
                    Based on {item.topics} topic test{item.topics === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card card-pad stack" aria-labelledby="learner-topics-title">
        <div>
          <h2 id="learner-topics-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Topic progress
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Published lessons with best scores and completion.
          </p>
        </div>
        {detail.topics.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No published lessons yet.
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.tableWide}`}>
              <thead>
                <tr>
                  <th>Lesson</th>
                  <th>Area</th>
                  <th>Status</th>
                  <th>Best score</th>
                  <th>Attempts</th>
                  <th>Completed</th>
                </tr>
              </thead>
              <tbody>
                {detail.topics.map((topic) => (
                  <tr key={topic.slug}>
                    <td>
                      <Link href={`/topics/${topic.slug}`} className={styles.link}>
                        {topic.title}
                      </Link>
                    </td>
                    <td>{topic.areaName}</td>
                    <td>
                      {topic.completed ? (
                        <span className="badge badge-success">Completed</span>
                      ) : topic.bestScore !== null ? (
                        <span className="badge badge-warning">Not passed yet</span>
                      ) : topic.viewedAt ? (
                        <span className="badge">Viewed</span>
                      ) : (
                        <span className="badge">Not started</span>
                      )}
                    </td>
                    <td>{topic.bestScore !== null ? `${topic.bestScore}%` : '—'}</td>
                    <td>{topic.attempts}</td>
                    <td className={styles.nowrap}>
                      {topic.completedAt ? formatDate(topic.completedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card card-pad stack" aria-labelledby="learner-tests-title">
        <div>
          <h2 id="learner-tests-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Topic test attempts
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Most recent submitted attempts, up to 50.
          </p>
        </div>
        {detail.testAttempts.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No topic tests submitted yet.
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.tableWide}`}>
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Score</th>
                  <th>Result</th>
                  <th>Correct</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {detail.testAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>{attempt.topicTitle}</td>
                    <td>{attempt.score !== null ? `${attempt.score}%` : '—'}</td>
                    <td>
                      {attempt.passed === true ? (
                        <span className="badge badge-success">Passed</span>
                      ) : attempt.passed === false ? (
                        <span className="badge badge-danger">Failed</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      {attempt.correctCount !== null && attempt.totalCount !== null
                        ? `${attempt.correctCount} / ${attempt.totalCount}`
                        : '—'}
                    </td>
                    <td className={styles.nowrap}>{formatDateTime(attempt.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card card-pad stack" aria-labelledby="learner-entry-title">
        <div>
          <h2 id="learner-entry-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Entry quiz history
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Latest entry quiz submissions, up to 20.
          </p>
        </div>
        {detail.entryAttempts.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No entry quiz submitted yet.
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.tableWide}`}>
              <thead>
                <tr>
                  <th>Submitted</th>
                  <th>Score</th>
                  <th>Weak areas</th>
                  <th>Strong areas</th>
                  <th>Recommended topic</th>
                </tr>
              </thead>
              <tbody>
                {detail.entryAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className={styles.nowrap}>{formatDateTime(attempt.submittedAt)}</td>
                    <td>{attempt.score !== null ? `${attempt.score}%` : '—'}</td>
                    <td>{areaList(attempt.weakAreas)}</td>
                    <td>{areaList(attempt.strongAreas)}</td>
                    <td>
                      {attempt.recommendedSlug
                        ? topicTitleBySlug.get(attempt.recommendedSlug) ?? attempt.recommendedSlug
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className={styles.twoCol}>
        <section className="card card-pad stack" aria-labelledby="learner-study-title">
          <div>
            <h2 id="learner-study-title" style={{ margin: 0, fontSize: '1.15rem' }}>
              Study activity
            </h2>
            <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
              Total {formatStudyTime(detail.summary.totalSeconds)} across{' '}
              {detail.summary.activeDayCount} active day
              {detail.summary.activeDayCount === 1 ? '' : 's'}.
            </p>
          </div>
          {detail.activity.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No study time recorded yet.
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Day (UTC)</th>
                    <th>Study time</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.activity.map((day) => (
                    <tr key={day.day}>
                      <td>{day.day}</td>
                      <td>{formatStudyTime(day.seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card card-pad stack" aria-labelledby="learner-roadmaps-title">
          <div>
            <h2 id="learner-roadmaps-title" style={{ margin: 0, fontSize: '1.15rem' }}>
              Roadmaps
            </h2>
            <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
              Roadmaps built by this account.
            </p>
          </div>
          {detail.roadmaps.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No roadmaps yet.
            </p>
          ) : (
            <ul className={styles.plainList}>
              {detail.roadmaps.map((roadmap) => (
                <li key={roadmap.id} className={styles.listItem}>
                  <div>
                    <strong>{roadmap.title}</strong>
                    <div className="muted small">
                      {roadmap.itemCount} lesson{roadmap.itemCount === 1 ? '' : 's'} · goal{' '}
                      {roadmap.goalId} · created {formatDate(roadmap.createdAt)}
                    </div>
                  </div>
                  {roadmap.isPublic ? (
                    <span className="badge badge-success">Public link</span>
                  ) : (
                    <span className="badge">Private</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

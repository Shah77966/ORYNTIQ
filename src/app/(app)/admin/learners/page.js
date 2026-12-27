import Link from 'next/link';
import AdminNav from '@/components/AdminNav.jsx';
import { IconDownload } from '@/components/icons.jsx';
import styles from '@/components/Admin.module.css';
import { getLearnerSummaries } from '@/lib/admin-queries.js';
import { formatDate, formatDateTime } from '@/lib/dates.js';
import { formatStudyTime } from '@/lib/progress.js';
import { requireAdmin } from '@/lib/session.js';

export const metadata = { title: 'Learners — Admin' };

export default async function AdminLearnersPage() {
  await requireAdmin();
  const learners = await getLearnerSummaries();

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Learners</h1>
          <p>
            Every account with completion counts, test totals, study time and last activity.
            Open an account for scores and weak areas.
          </p>
        </div>
        <div className={styles.headerActions}>
          <a href="/api/admin/export?type=learners" download className="btn btn-secondary">
            <IconDownload size={17} />
            Export learners CSV
          </a>
          <a href="/api/admin/export?type=attempts" download className="btn btn-secondary">
            <IconDownload size={17} />
            Export attempts CSV
          </a>
        </div>
      </header>

      <AdminNav active="learners" />

      <section className="card card-pad stack" aria-labelledby="learner-list-title">
        <div className="row">
          <h2 id="learner-list-title" style={{ margin: 0, fontSize: '1.2rem' }}>
            All accounts
          </h2>
          <span className="badge">{learners.length}</span>
        </div>

        {learners.length === 0 ? (
          <div className="empty-state">
            <h2>No accounts yet</h2>
            <p>New sign-ups appear here.</p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.tableWide}`}>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Completed topics</th>
                  <th>Topic tests</th>
                  <th>Entry quiz</th>
                  <th>Study time</th>
                  <th>Last active</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {learners.map((learner) => (
                  <tr key={learner.id}>
                    <td className={styles.accountCell}>
                      <Link href={`/admin/learners/${learner.id}`} className={styles.link}>
                        {learner.name || learner.email}
                      </Link>
                      <span className={styles.accountEmail}>{learner.email}</span>
                    </td>
                    <td>
                      <span
                        className={`badge ${learner.role === 'ADMIN' ? 'badge-primary' : ''}`}
                      >
                        {learner.role === 'ADMIN' ? 'Admin' : 'Learner'}
                      </span>
                    </td>
                    <td>
                      {learner.disabled ? (
                        <span className="badge badge-danger">Disabled</span>
                      ) : (
                        <span className="badge badge-success">Active</span>
                      )}
                    </td>
                    <td>{learner.completedTopics}</td>
                    <td>{learner.testAttempts}</td>
                    <td>
                      {learner.entry?.score !== null && learner.entry?.score !== undefined
                        ? `${learner.entry.score}%`
                        : 'Not taken'}
                    </td>
                    <td className={styles.nowrap}>
                      {formatStudyTime(learner.studySeconds)}
                    </td>
                    <td className={styles.nowrap}>
                      {learner.lastActiveAt ? formatDateTime(learner.lastActiveAt) : 'Never'}
                    </td>
                    <td className={styles.nowrap}>{formatDate(learner.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

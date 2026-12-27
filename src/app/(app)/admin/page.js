import Link from 'next/link';
import AdminNav from '@/components/AdminNav.jsx';
import { IconDownload, IconPencil, IconUsers } from '@/components/icons.jsx';
import styles from '@/components/Admin.module.css';
import { getAdminCounts, getLearnerSummaries } from '@/lib/admin-queries.js';
import { formatDate, formatDateTime } from '@/lib/dates.js';
import { requireAdmin } from '@/lib/session.js';

export const metadata = { title: 'Admin' };

export default async function AdminPage() {
  await requireAdmin();
  const [counts, learners] = await Promise.all([getAdminCounts(), getLearnerSummaries()]);
  const recentUsers = learners.slice(0, 8);

  const stats = [
    { label: 'All accounts', value: counts.totalUsers },
    { label: 'Learners', value: counts.totalLearners },
    { label: 'Disabled', value: counts.disabledUsers },
    { label: 'Published lessons', value: counts.publishedTopics },
    { label: 'Draft lessons', value: counts.draftTopics },
    { label: 'Roadmaps', value: counts.totalRoadmaps },
    { label: 'Submitted tests', value: counts.submittedTests },
  ];

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Admin overview</h1>
          <p>Manage learners, review progress, edit content and export data.</p>
        </div>
      </header>

      <AdminNav active="overview" />

      <div className={styles.stats} aria-label="Platform totals">
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <p className={styles.statLabel}>{stat.label}</p>
            <p className={styles.statValue}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className={styles.quickGrid}>
        <Link href="/admin/learners" className={`card card-pad card-hover ${styles.quickCard}`}>
          <span className={styles.quickIcon} aria-hidden="true">
            <IconUsers size={20} />
          </span>
          <h2>Manage learners</h2>
          <p className="muted small">
            Review scores, weak areas, study time and last activity. Disable or re-enable
            accounts.
          </p>
        </Link>
        <Link href="/admin/content" className={`card card-pad card-hover ${styles.quickCard}`}>
          <span className={styles.quickIcon} aria-hidden="true">
            <IconPencil size={20} />
          </span>
          <h2>Edit content</h2>
          <p className="muted small">
            Change lesson text and quiz questions, publish drafts or move a lesson back to
            draft.
          </p>
        </Link>
        <a
          href="/api/admin/export?type=learners"
          download
          className={`card card-pad card-hover ${styles.quickCard}`}
        >
          <span className={styles.quickIcon} aria-hidden="true">
            <IconDownload size={20} />
          </span>
          <h2>Learners CSV</h2>
          <p className="muted small">
            Download every account with completion counts, test totals and study time.
          </p>
        </a>
        <a
          href="/api/admin/export?type=attempts"
          download
          className={`card card-pad card-hover ${styles.quickCard}`}
        >
          <span className={styles.quickIcon} aria-hidden="true">
            <IconDownload size={20} />
          </span>
          <h2>Test attempts CSV</h2>
          <p className="muted small">
            Download submitted topic test attempts with scores, results and timestamps.
          </p>
        </a>
      </div>

      <section className="card card-pad stack" aria-labelledby="recent-accounts">
        <div className="row">
          <div className="spacer">
            <h2 id="recent-accounts" style={{ margin: 0, fontSize: '1.2rem' }}>
              Recent accounts
            </h2>
            <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
              The newest accounts first.
            </p>
          </div>
          <Link href="/admin/learners" className="btn btn-secondary btn-sm">
            View all learners
          </Link>
        </div>

        {recentUsers.length === 0 ? (
          <div className="empty-state">
            <p>No accounts yet.</p>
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
                  <th>Last active</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.map((learner) => (
                  <tr key={learner.id}>
                    <td className={styles.accountCell}>
                      <Link
                        href={`/admin/learners/${learner.id}`}
                        className={styles.link}
                      >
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

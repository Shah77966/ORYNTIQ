import Link from 'next/link';
import AdminNav from '@/components/AdminNav.jsx';
import { IconExternal, IconPencil } from '@/components/icons.jsx';
import styles from '@/components/Admin.module.css';
import { getAdminContentList } from '@/lib/admin-queries.js';
import { formatDateTime } from '@/lib/dates.js';
import { requireAdmin } from '@/lib/session.js';

export const metadata = { title: 'Content — Admin' };

export default async function AdminContentPage() {
  await requireAdmin();
  const { topics, missing } = await getAdminContentList();
  const publishedCount = topics.filter((topic) => topic.status === 'PUBLISHED').length;

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Content</h1>
          <p>
            Edit lesson text, quizzes and publishing status. Draft lessons are visible to
            admins only.
          </p>
        </div>
      </header>

      <AdminNav active="content" />

      <div className="alert alert-info">
        <p>
          Lessons are seeded from <code>content/topics/*.json</code>. Edits here save to the
          database immediately. Re-running <code>npm run db:seed</code> reloads matching
          lessons from the files, so copy lasting changes back into the file too.
        </p>
      </div>

      <section className="card card-pad stack" aria-labelledby="admin-content-list-title">
        <div className="row">
          <div className="spacer">
            <h2 id="admin-content-list-title" style={{ margin: 0, fontSize: '1.2rem' }}>
              Seeded lessons
            </h2>
            <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
              {publishedCount} published · {topics.length - publishedCount} draft
            </p>
          </div>
          <span className="badge">{topics.length}</span>
        </div>

        {topics.length === 0 ? (
          <div className="empty-state">
            <h2>No lessons yet</h2>
            <p>
              Run <code>npm run db:seed</code> to load lessons from the content files.
            </p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.tableWide}`}>
              <thead>
                <tr>
                  <th>Lesson</th>
                  <th>Area</th>
                  <th>Status</th>
                  <th>Quiz questions</th>
                  <th>Prerequisites</th>
                  <th>Needed by</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {topics.map((topic) => (
                  <tr key={topic.slug}>
                    <td className={styles.accountCell}>
                      <Link href={`/admin/content/${topic.slug}`} className={styles.link}>
                        {topic.title}
                      </Link>
                      <span className={styles.accountEmail}>
                        <code>{topic.slug}</code>
                      </span>
                    </td>
                    <td>{topic.areaName}</td>
                    <td>
                      {topic.status === 'PUBLISHED' ? (
                        <span className="badge badge-success">Published</span>
                      ) : (
                        <span className="badge badge-warning">Draft</span>
                      )}
                    </td>
                    <td>{topic.questionCount}</td>
                    <td>
                      {topic.prerequisites.length === 0
                        ? '—'
                        : topic.prerequisites
                            .map(
                              (item) =>
                                `${item.title}${item.status !== 'PUBLISHED' ? ' (draft)' : ''}`,
                            )
                            .join(', ')}
                    </td>
                    <td>
                      {topic.dependents.length === 0
                        ? '—'
                        : topic.dependents
                            .map(
                              (item) =>
                                `${item.title}${item.status !== 'PUBLISHED' ? ' (draft)' : ''}`,
                            )
                            .join(', ')}
                    </td>
                    <td className={styles.nowrap}>{formatDateTime(topic.updatedAt)}</td>
                    <td>
                      <div className={styles.rowActions}>
                        <Link
                          href={`/admin/content/${topic.slug}`}
                          className="btn btn-primary btn-sm"
                        >
                          <IconPencil size={15} />
                          Edit
                        </Link>
                        <Link
                          href={`/topics/${topic.slug}`}
                          className="btn btn-secondary btn-sm"
                        >
                          <IconExternal size={15} />
                          Preview
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card card-pad stack" aria-labelledby="admin-content-missing-title">
        <div>
          <h2 id="admin-content-missing-title" style={{ margin: 0, fontSize: '1.2rem' }}>
            Curriculum topics not written yet
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Add a file in <code>content/topics/&lt;slug&gt;.json</code>, run{' '}
            <code>npm run content:check</code>, then <code>npm run db:seed</code>.
          </p>
        </div>
        {missing.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            All {topics.length} curriculum topics are seeded.
          </p>
        ) : (
          <ul className={styles.missingList}>
            {missing.map((slug) => (
              <li key={slug} className={styles.missingItem}>
                <code>{slug}</code>
                <span className="badge">Not written yet</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

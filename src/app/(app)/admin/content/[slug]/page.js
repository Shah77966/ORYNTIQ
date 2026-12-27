import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminNav from '@/components/AdminNav.jsx';
import ContentEditor from '@/components/ContentEditor.jsx';
import { IconEye } from '@/components/icons.jsx';
import styles from '@/components/Admin.module.css';
import { getAdminTopicForEdit } from '@/lib/admin-queries.js';
import { formatDateTime } from '@/lib/dates.js';
import { requireAdmin } from '@/lib/session.js';

export const metadata = { title: 'Edit lesson — Admin' };

export default async function AdminContentEditPage({ params }) {
  await requireAdmin();
  const { slug } = await params;
  const topic = await getAdminTopicForEdit(slug);
  if (!topic) notFound();

  return (
    <div className="stack">
      <nav aria-label="Breadcrumb" className="row small muted">
        <Link href="/admin/content">Content</Link>
        <span aria-hidden="true">/</span>
        <span>{topic.slug}</span>
      </nav>

      <AdminNav active="content" />

      <header className="page-header">
        <div>
          <p className="eyebrow">Edit lesson</p>
          <h1>{topic.lesson.title || topic.slug}</h1>
          <p>
            <code>{topic.slug}</code> · Last saved {formatDateTime(topic.updatedAt)}
          </p>
          <div className={styles.tagRow} style={{ marginTop: '0.6rem' }}>
            {topic.status === 'PUBLISHED' ? (
              <span className="badge badge-success">Published</span>
            ) : (
              <span className="badge badge-warning">Draft — admin preview only</span>
            )}
            {topic.publishedAt ? (
              <span className="badge">
                First published {formatDateTime(topic.publishedAt)}
              </span>
            ) : null}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link href={`/topics/${topic.slug}`} className="btn btn-secondary">
            <IconEye size={17} />
            Preview lesson
          </Link>
        </div>
      </header>

      <ContentEditor
        key={topic.slug}
        topic={{
          slug: topic.slug,
          status: topic.status,
          lesson: topic.lesson,
          quiz: topic.quiz,
          prerequisites: topic.prerequisites,
          dependents: topic.dependents,
        }}
      />
    </div>
  );
}

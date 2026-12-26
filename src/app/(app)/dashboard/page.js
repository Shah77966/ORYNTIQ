import Link from 'next/link';
import { requireUser } from '@/lib/session.js';
import { prisma } from '@/lib/db.js';
import { IconBook, IconShield } from '@/components/icons.jsx';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await requireUser();
  const [publishedTopics, completedTopics] = await Promise.all([
    prisma.topic.count({ where: { status: 'PUBLISHED' } }),
    prisma.topicProgress.count({ where: { userId: user.id, completedAt: { not: null } } }),
  ]);
  const firstName = (user.name || '').trim().split(/\s+/)[0];

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>{firstName ? `Welcome, ${firstName}` : 'Welcome back'}</h1>
          <p>Your learning snapshot. Pick up where you left off, or start with a short check.</p>
        </div>
      </header>

      <div className="card card-pad">
        {publishedTopics === 0 ? (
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
        ) : (
          <div className="stack">
            <h2>Your progress</h2>
            <p className="muted" style={{ margin: 0 }}>
              {completedTopics} of {publishedTopics} topics completed. Open Topics to start
              studying.
            </p>
            <div>
              <Link href="/topics" className="btn btn-primary">
                Browse topics
              </Link>
            </div>
          </div>
        )}
      </div>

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

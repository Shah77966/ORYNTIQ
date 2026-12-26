import { requireAdmin } from '@/lib/session.js';
import { prisma } from '@/lib/db.js';

export const metadata = { title: 'Admin' };

export default async function AdminPage() {
  await requireAdmin();
  const [totalUsers, totalLearners, disabledUsers, recentUsers] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'LEARNER' } }),
    prisma.user.count({ where: { disabledAt: { not: null } } }),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        disabledAt: true,
        createdAt: true,
        lastActiveAt: true,
      },
    }),
  ]);

  const formatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Admin overview</h1>
          <p>Manage learners, review progress and publish content.</p>
        </div>
      </header>

      <div className="card card-pad" style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div>
          <div className="muted small">All accounts</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800 }}>{totalUsers}</div>
        </div>
        <div>
          <div className="muted small">Learners</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800 }}>{totalLearners}</div>
        </div>
        <div>
          <div className="muted small">Disabled</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800 }}>{disabledUsers}</div>
        </div>
      </div>

      <section className="card card-pad" aria-labelledby="recent-accounts">
        <h2 id="recent-accounts" style={{ fontSize: '1.2rem' }}>
          Recent accounts
        </h2>
        {recentUsers.length === 0 ? (
          <div className="empty-state">
            <p>No accounts yet.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.92rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', color: 'var(--text-3)' }}>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Name</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Email</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Role</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Status</th>
                  <th style={{ padding: '0.5rem 0.6rem' }}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.map((user) => (
                  <tr key={user.id} style={{ borderTop: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{user.name || '—'}</td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{user.email}</td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>
                      <span className={`badge ${user.role === 'ADMIN' ? 'badge-primary' : ''}`}>
                        {user.role === 'ADMIN' ? 'Admin' : 'Learner'}
                      </span>
                    </td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>
                      {user.disabledAt ? (
                        <span className="badge badge-danger">Disabled</span>
                      ) : (
                        <span className="badge badge-success">Active</span>
                      )}
                    </td>
                    <td style={{ padding: '0.55rem 0.6rem' }}>{formatter.format(user.createdAt)}</td>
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

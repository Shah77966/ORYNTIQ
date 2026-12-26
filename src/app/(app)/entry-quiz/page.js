import Link from 'next/link';
import EntryQuizRunner from '@/components/EntryQuizRunner.jsx';
import quizStyles from '@/components/Quiz.module.css';
import { getAreaName } from '@/lib/areas.js';
import { prisma } from '@/lib/db.js';
import { requireUser } from '@/lib/session.js';

export const metadata = { title: 'Entry quiz' };

function parseAreas(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.area === 'string' &&
        Number.isFinite(item.asked) &&
        Number.isFinite(item.correct) &&
        Number.isFinite(item.percent),
    )
    .map((item) => ({
      area: item.area,
      name: typeof item.name === 'string' ? item.name : getAreaName(item.area),
      asked: item.asked,
      correct: item.correct,
      percent: item.percent,
    }));
}

function formatDate(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date);
}

export default async function EntryQuizPage() {
  const user = await requireUser();
  const latest = await prisma.entryAttempt.findFirst({
    where: { userId: user.id, submittedAt: { not: null } },
    orderBy: { submittedAt: 'desc' },
    select: {
      id: true,
      submittedAt: true,
      score: true,
      areas: true,
      strongAreas: true,
      weakAreas: true,
      recommendedSlug: true,
    },
  });

  const recommendedTopic = latest?.recommendedSlug
    ? await prisma.topic.findFirst({
        where: { slug: latest.recommendedSlug, status: 'PUBLISHED' },
        select: { slug: true, title: true },
      })
    : null;

  const areas = parseAreas(latest?.areas);
  const strong = new Set(Array.isArray(latest?.strongAreas) ? latest.strongAreas : []);
  const weak = new Set(Array.isArray(latest?.weakAreas) ? latest.weakAreas : []);

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Entry quiz</p>
          <h1>Entry quiz</h1>
          <p>
            A short check across the subject areas. It suggests one topic to start with. It is not
            a grade.
          </p>
        </div>
        <Link href="/topics" className="btn btn-secondary">
          Browse all topics
        </Link>
      </header>

      {latest ? (
        <section className="card card-pad stack" aria-labelledby="last-entry-result">
          <div>
            <p className="eyebrow" style={{ marginBottom: '0.35rem' }}>
              Your last result
            </p>
            <h2 id="last-entry-result" style={{ margin: 0 }}>
              You scored {latest.score ?? 0}%
            </h2>
            <p className="muted small" style={{ margin: '0.3rem 0 0' }}>
              Taken {formatDate(latest.submittedAt)}. A new entry quiz below replaces this
              recommendation.
            </p>
          </div>
          {areas.length > 0 ? (
            <ul className={quizStyles.areaList} style={{ marginTop: 0 }}>
              {areas.map((area) => (
                <li key={area.area} className={quizStyles.areaRow}>
                  <span className={quizStyles.areaName}>{area.name}</span>
                  {strong.has(area.area) ? (
                    <span className="badge badge-success">Strong</span>
                  ) : null}
                  {weak.has(area.area) ? (
                    <span className="badge badge-warning">Needs work</span>
                  ) : null}
                  {!strong.has(area.area) && !weak.has(area.area) ? (
                    <span className="badge">Getting there</span>
                  ) : null}
                  <span className={quizStyles.areaScore}>
                    {area.correct} of {area.asked} correct ({area.percent}%)
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {recommendedTopic ? (
            <p style={{ margin: 0 }}>
              Recommended next:{' '}
              <Link href={`/topics/${recommendedTopic.slug}`}>
                <strong>{recommendedTopic.title}</strong>
              </Link>
            </p>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              No next topic to suggest right now. Browse the topics and pick one you like.
            </p>
          )}
        </section>
      ) : null}

      <EntryQuizRunner />
    </div>
  );
}

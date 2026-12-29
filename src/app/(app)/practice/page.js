import PracticeRunner from '@/components/PracticeRunner.jsx';
import { getPracticeNext } from '@/lib/practice-server.js';
import { requireUser } from '@/lib/session.js';

export const metadata = { title: 'Practice' };

export default async function PracticePage() {
  const user = await requireUser();
  let initialData = null;
  try {
    initialData = await getPracticeNext(user);
  } catch {
    initialData = null;
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">Spaced review</p>
          <h1>Practice</h1>
          <p>
            Short mixed questions that help ideas stick. Wrong answers return after 10 minutes;
            correct answers come back after 1, 3, 7, 14, then 30 days.
          </p>
        </div>
      </header>
      <PracticeRunner initialData={initialData} />
    </div>
  );
}

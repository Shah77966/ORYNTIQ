'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/fetch-json.js';
import styles from './Roadmap.module.css';

export default function RoadmapCreateForm({ goals }) {
  const router = useRouter();
  const [selected, setSelected] = useState(() => goals.find((goal) => goal.ready)?.id ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const readyGoals = goals.filter((goal) => goal.ready);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!selected) return;
    setError('');
    setSubmitting(true);
    try {
      const roadmap = await postJson('/api/roadmaps', { goalId: selected });
      router.push(`/roadmaps/${roadmap.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <ul className={styles.goalList}>
        {goals.map((goal) => {
          const isSelected = selected === goal.id;
          return (
            <li key={goal.id}>
              <label
                className={`${styles.goalCard} ${isSelected ? styles.goalCardSelected : ''} ${
                  goal.ready ? '' : styles.goalDisabled
                }`}
              >
                <input
                  type="radio"
                  name="goal"
                  className={styles.radio}
                  value={goal.id}
                  checked={isSelected}
                  onChange={() => setSelected(goal.id)}
                  disabled={!goal.ready || submitting}
                />
                <span className={styles.goalBody}>
                  <span className={styles.goalTitle}>{goal.title}</span>
                  <span className={styles.goalDescription}>{goal.description}</span>
                  <span className={styles.goalBadges}>
                    {goal.ready ? (
                      <span className="badge badge-success">
                        {goal.availableTopics} lesson
                        {goal.availableTopics === 1 ? '' : 's'} ready
                      </span>
                    ) : (
                      <span className="badge badge-warning">Lessons coming soon</span>
                    )}
                    {goal.ready && goal.availableTopics < goal.totalTopics ? (
                      <span className="badge">
                        {goal.availableTopics} of {goal.totalTopics} goal topics available now
                      </span>
                    ) : null}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {readyGoals.length === 0 ? (
        <div className="alert alert-warning" role="status">
          <p>No roadmap can be built yet. Lessons for these goals are still being written.</p>
        </div>
      ) : null}
      {error ? (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={!selected || submitting}>
          {submitting ? <span className="spinner" aria-hidden="true" /> : null}
          {submitting ? 'Building roadmap…' : 'Build my roadmap'}
        </button>
        <span className={styles.note}>You can share it with a public link later.</span>
      </div>
    </form>
  );
}

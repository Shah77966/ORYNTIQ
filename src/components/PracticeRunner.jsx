'use client';

import { useState } from 'react';
import Link from 'next/link';
import { postJson } from '@/lib/fetch-json.js';
import { IconCheck, IconRefresh } from './icons.jsx';
import styles from './Quiz.module.css';

async function fetchNextQuestion() {
  let response;
  try {
    response = await fetch('/api/practice/next', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message || 'Could not load practice. Please try again.');
  }
  return data;
}

function statusFromData(data) {
  return data?.question ? 'question' : 'empty';
}

export default function PracticeRunner({ initialData = null }) {
  const [status, setStatus] = useState(() =>
    initialData ? statusFromData(initialData) : 'error',
  );
  const [question, setQuestion] = useState(initialData?.question ?? null);
  const [source, setSource] = useState(initialData?.source ?? null);
  const [stats, setStats] = useState(
    initialData?.stats ?? { dueCount: 0, totalReviewed: 0 },
  );
  const [nextReview, setNextReview] = useState(initialData?.nextReview ?? null);
  const [selected, setSelected] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(
    initialData ? '' : 'Could not load practice. Please try again.',
  );

  function applyNext(data) {
    setQuestion(data?.question ?? null);
    setSource(data?.source ?? null);
    setStats(data?.stats ?? { dueCount: 0, totalReviewed: 0 });
    setNextReview(data?.nextReview ?? null);
    setSelected(null);
    setResult(null);
    setError('');
    setStatus(statusFromData(data));
  }

  async function loadNext() {
    setStatus('loading');
    setError('');
    setResult(null);
    setSelected(null);
    try {
      const data = await fetchNextQuestion();
      applyNext(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load practice. Please try again.');
      setStatus('error');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!question || selected === null || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const data = await postJson('/api/practice/answer', {
        questionId: question.id,
        choice: selected,
      });
      setResult(data);
      setStats(data.stats ?? stats);
      setStatus('feedback');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check that answer. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function statBadge() {
    if (stats.dueCount > 0) {
      return (
        <span className="badge badge-warning">
          {stats.dueCount} due now
        </span>
      );
    }
    return <span className="badge">{stats.totalReviewed} practiced</span>;
  }

  if (status === 'loading') {
    return (
      <section className={styles.panel} aria-busy="true" aria-live="polite">
        <p className={styles.note}>Loading your next practice question…</p>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className={styles.panel} role="alert" aria-labelledby="practice-error-title">
        <h2 id="practice-error-title" className={styles.resultTitle}>
          Could not load practice
        </h2>
        <p className={styles.introText}>{error}</p>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={loadNext}>
            <IconRefresh size={17} />
            Try again
          </button>
          <Link href="/dashboard" className="btn btn-secondary">
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  if (status === 'empty') {
    return (
      <section className={styles.panel} aria-labelledby="practice-empty-title">
        <p className="eyebrow" style={{ margin: 0 }}>
          Spaced review
        </p>
        <h2 id="practice-empty-title" className={styles.resultTitle}>
          You are all caught up
        </h2>
        <p className={styles.introText}>
          {nextReview
            ? `Your next review is due ${nextReview.label}.`
            : 'No practice questions are ready right now. New questions appear as topics are published.'}
        </p>
        <p className={styles.note}>
          Wrong answers return after 10 minutes. Correct answers come back after 1, 3, 7, 14,
          then 30 days.
        </p>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={loadNext}>
            <IconRefresh size={17} />
            Check again
          </button>
          <Link href="/topics" className="btn btn-secondary">
            Browse lessons
          </Link>
        </div>
      </section>
    );
  }

  if (status === 'feedback' && result && question) {
    return (
      <section className={styles.panel} aria-labelledby="practice-feedback-title">
        <div className={styles.questionMeta}>
          <span className="badge badge-primary">{question.topic.title}</span>
          <span className="badge">{source === 'due' ? 'Due review' : 'New question'}</span>
          <span className={styles.progressLabel} style={{ marginLeft: 'auto' }}>
            {statBadge()}
          </span>
        </div>
        <h2 id="practice-feedback-title" className={styles.resultTitle}>
          {result.correct ? 'Correct' : 'Not quite yet'}
        </h2>
        <p className={styles.questionText}>{question.question}</p>
        <ul className={styles.reviewChoices}>
          {question.choices.map((choice, choiceIndex) => {
            const isCorrect = choiceIndex === result.correctAnswer;
            const isSelected = choiceIndex === selected;
            return (
              <li
                key={choiceIndex}
                className={`${styles.choicePill} ${
                  isCorrect ? styles.choiceCorrect : ''
                } ${isSelected && !isCorrect ? styles.choiceWrong : ''}`}
              >
                <span>{choice}</span>
                {isCorrect ? (
                  <span className={styles.choiceTag}>Correct answer</span>
                ) : isSelected ? (
                  <span className={styles.choiceTag}>Your answer</span>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className={styles.explanation}>
          <strong>Why: </strong>
          {result.explanation}
        </div>
        <p className={styles.note}>
          Next review {result.nextReview.label}.{' '}
          {result.correct
            ? 'This card moves up the spaced-review schedule.'
            : 'This card will come back soon so it sticks.'}
        </p>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={loadNext}>
            Next question
          </button>
          <Link href={`/topics/${question.topic.slug}`} className="btn btn-secondary">
            Review this lesson
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            Dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form
      className={styles.panel}
      onSubmit={handleSubmit}
      aria-label="Practice question"
      data-question-id={question.id}
    >
      <div className={styles.questionMeta}>
        <span className="badge badge-primary">{question.topic.title}</span>
        <span className="badge">{source === 'due' ? 'Due review' : 'New question'}</span>
        <span className={styles.progressLabel} style={{ marginLeft: 'auto' }}>
          {statBadge()}
        </span>
      </div>
      {error ? (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
      <fieldset className={`${styles.fieldset} ${styles.questionBlock}`}>
        <legend className={styles.questionText}>
          <span className={styles.questionNumber}>Practice question</span>
          {question.question}
        </legend>
        <div className={styles.optionList}>
          {question.choices.map((choice, choiceIndex) => {
            const checked = selected === choiceIndex;
            return (
              <label
                key={choiceIndex}
                className={`${styles.option} ${checked ? styles.optionSelected : ''}`}
              >
                <input
                  type="radio"
                  className={styles.radio}
                  name="practice-choice"
                  checked={checked}
                  onChange={() => setSelected(choiceIndex)}
                  disabled={submitting}
                />
                <span>{choice}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className={styles.navRow}>
        <p className={styles.note}>
          Wrong answers return in 10 minutes. Correct answers move up the review schedule.
        </p>
        <button
          type="submit"
          className="btn btn-primary btn-lg"
          disabled={selected === null || submitting}
        >
          {submitting ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <IconCheck size={18} />
          )}
          {submitting ? 'Checking…' : 'Check answer'}
        </button>
      </div>
    </form>
  );
}

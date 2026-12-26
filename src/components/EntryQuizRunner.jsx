'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/fetch-json.js';
import QuizReview from './QuizReview.jsx';
import { IconArrowLeft, IconArrowRight, IconCheck, IconRefresh } from './icons.jsx';
import styles from './Quiz.module.css';

function EntryResult({ result, onRetake }) {
  const strong = new Set(result.strongAreas);
  const weak = new Set(result.weakAreas);
  const hasWeak = result.weakAreas.length > 0;
  const recommendedTitle = result.recommendedTitle || result.recommendedSlug;

  return (
    <div className="stack">
      <section className={styles.panel} aria-labelledby="entry-result-title">
        <div className={styles.resultTop}>
          <div className={styles.scoreDial} aria-hidden="true">
            <span className={styles.scoreValue}>{result.score}%</span>
            <span className={styles.scoreCaption}>
              {result.correctCount}/{result.totalCount}
            </span>
          </div>
          <div>
            <p className="eyebrow">Entry quiz complete</p>
            <h2 id="entry-result-title" className={styles.resultTitle}>
              Your starting map
            </h2>
            <p className={styles.resultText}>
              This is a guide, not a grade. Start where the map points, or explore any topic you
              like.
            </p>
          </div>
        </div>

        {result.recommendedSlug ? (
          <div className={styles.recommended}>
            <h3>Recommended starting topic: {recommendedTitle}</h3>
            <p>
              {hasWeak
                ? 'Start here. It is the earliest lesson in the area that needs the most work.'
                : 'Start here. It is the first published lesson you have not passed yet.'}
            </p>
            <div className={styles.actions}>
              <Link href={`/topics/${result.recommendedSlug}`} className="btn btn-primary">
                Open {recommendedTitle}
              </Link>
              <Link href="/dashboard" className="btn btn-secondary">
                Go to dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className={styles.recommended}>
            <h3>No next topic to suggest</h3>
            <p>
              You have no weak areas right now, or you have already passed every published topic.
              Pick any topic to keep practicing.
            </p>
            <div className={styles.actions}>
              <Link href="/topics" className="btn btn-primary">
                Browse topics
              </Link>
              <Link href="/dashboard" className="btn btn-secondary">
                Go to dashboard
              </Link>
            </div>
          </div>
        )}

        {result.areas.length > 0 ? (
          <div>
            <h3 className={styles.sectionTitle}>By area</h3>
            <ul className={styles.areaList}>
              {result.areas.map((area) => (
                <li key={area.area} className={styles.areaRow}>
                  <span className={styles.areaName}>{area.name}</span>
                  {strong.has(area.area) ? <span className="badge badge-success">Strong</span> : null}
                  {weak.has(area.area) ? <span className="badge badge-warning">Needs work</span> : null}
                  {!strong.has(area.area) && !weak.has(area.area) ? (
                    <span className="badge">Getting there</span>
                  ) : null}
                  <span className={styles.areaScore}>
                    {area.correct} of {area.asked} correct ({area.percent}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onRetake}>
            <IconRefresh size={17} />
            Retake entry quiz
          </button>
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="entry-review-title">
        <h2 id="entry-review-title" className={styles.sectionTitle} style={{ marginTop: 0 }}>
          Review every question
        </h2>
        <QuizReview results={result.results} showArea />
      </section>
    </div>
  );
}

export default function EntryQuizRunner() {
  const router = useRouter();
  const [phase, setPhase] = useState('intro');
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function startQuiz() {
    setError('');
    setPhase('loading');
    try {
      const data = await postJson('/api/entry-quiz', {});
      setAttempt(data);
      setAnswers({});
      setIndex(0);
      setResult(null);
      setPhase('active');
    } catch (err) {
      setError(err.message);
      setPhase('intro');
    }
  }

  function choose(questionId, choice) {
    setAnswers((previous) => ({ ...previous, [questionId]: choice }));
  }

  async function submitQuiz() {
    if (!attempt) return;
    setError('');
    setPhase('submitting');
    try {
      const payload = {
        answers: attempt.questions.map((question) => ({
          questionId: question.id,
          choice: Object.prototype.hasOwnProperty.call(answers, question.id)
            ? answers[question.id]
            : null,
        })),
      };
      const data = await postJson(`/api/entry-quiz/${attempt.attemptId}/submit`, payload);
      setResult(data);
      setPhase('result');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setPhase('active');
    }
  }

  function restart() {
    setAttempt(null);
    setAnswers({});
    setIndex(0);
    setResult(null);
    setError('');
    setPhase('intro');
  }

  if (phase === 'result' && result) {
    return <EntryResult result={result} onRetake={restart} />;
  }

  if (attempt && (phase === 'active' || phase === 'submitting')) {
    const total = attempt.questions.length;
    const safeIndex = Math.min(index, total - 1);
    const question = attempt.questions[safeIndex];
    const answered = Object.prototype.hasOwnProperty.call(answers, question.id);
    const selected = answers[question.id];
    const isLast = safeIndex === total - 1;
    const submitting = phase === 'submitting';
    const progress = Math.round(((safeIndex + 1) / total) * 100);

    return (
      <section className={styles.panel} aria-labelledby="entry-question-heading">
        <div className={styles.questionMeta}>
          <span className="badge badge-primary">{question.areaName}</span>
          <span className="badge">{question.topicTitle}</span>
          <span className={styles.progressLabel} style={{ marginLeft: 'auto' }}>
            Question {safeIndex + 1} of {total}
          </span>
        </div>
        <div className="progress-track" aria-hidden="true">
          <div className="progress-bar" style={{ width: `${progress}%` }} />
        </div>
        {error ? (
          <div className="alert alert-error" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
        <fieldset className={styles.fieldset}>
          <legend id="entry-question-heading" className={styles.questionText}>
            {question.question}
          </legend>
          <div className={styles.optionList}>
            {question.choices.map((choice, choiceIndex) => {
              const active = answered && selected === choiceIndex;
              return (
                <label
                  key={choiceIndex}
                  className={`${styles.option} ${active ? styles.optionSelected : ''}`}
                >
                  <input
                    type="radio"
                    className={styles.radio}
                    name={`entry-${question.id}`}
                    checked={active}
                    onChange={() => choose(question.id, choiceIndex)}
                    disabled={submitting}
                  />
                  <span>{choice}</span>
                </label>
              );
            })}
            <label
              className={`${styles.option} ${styles.optionUnknown} ${
                answered && selected === null ? styles.optionSelected : ''
              }`}
            >
              <input
                type="radio"
                className={styles.radio}
                name={`entry-${question.id}`}
                checked={answered && selected === null}
                onChange={() => choose(question.id, null)}
                disabled={submitting}
              />
              <span>I don&apos;t know this one</span>
            </label>
          </div>
        </fieldset>
        <div className={styles.navRow}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            disabled={safeIndex === 0 || submitting}
          >
            <IconArrowLeft size={17} />
            Back
          </button>
          {isLast ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={submitQuiz}
              disabled={!answered || submitting}
            >
              {submitting ? (
                <span className="spinner" aria-hidden="true" />
              ) : (
                <IconCheck size={17} />
              )}
              {submitting ? 'Checking…' : 'Submit answers'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIndex((value) => Math.min(total - 1, value + 1))}
              disabled={!answered}
            >
              Next question
              <IconArrowRight size={17} />
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="entry-intro-title">
      <h2 id="entry-intro-title" className={styles.introTitle}>
        Find your starting point
      </h2>
      <p className={styles.introText}>
        This short check asks a few questions from each area. It is not a pass or fail test. It
        only helps us point you to a good first lesson.
      </p>
      <ul className={styles.rules}>
        <li>Questions are picked from the published topic areas, two per area.</li>
        <li>
          Every question has an &ldquo;I don&apos;t know&rdquo; option. Use it honestly. Skipping
          is better than guessing.
        </li>
        <li>
          At the end you will see which areas look strong, which need work, and one topic to start
          with.
        </li>
        <li>You can retake it any time. The newest result becomes your recommendation.</li>
      </ul>
      {error ? (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
      <div className={styles.actions}>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={startQuiz}
          disabled={phase === 'loading'}
        >
          {phase === 'loading' ? <span className="spinner" aria-hidden="true" /> : null}
          {phase === 'loading' ? 'Loading questions…' : 'Start entry quiz'}
        </button>
        <Link href="/topics" className="btn btn-secondary">
          Browse topics instead
        </Link>
      </div>
    </section>
  );
}

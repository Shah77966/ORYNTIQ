'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/fetch-json.js';
import QuizReview from './QuizReview.jsx';
import { IconCheck, IconRefresh } from './icons.jsx';
import styles from './Quiz.module.css';

export default function TopicTestRunner({ topic, progress, questionCount }) {
  const router = useRouter();
  const [phase, setPhase] = useState('intro');
  const [test, setTest] = useState(null);
  const [selections, setSelections] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const hasEnoughQuestions = questionCount >= 5;

  async function startTest() {
    setError('');
    setPhase('loading');
    try {
      const data = await postJson(`/api/topics/${topic.slug}/test`, {});
      setTest(data);
      setSelections({});
      setResult(null);
      setPhase('active');
    } catch (err) {
      setError(err.message);
      setPhase('intro');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!test) return;
    setError('');
    setPhase('submitting');
    try {
      const answers = test.questions.map((question) => ({
        questionId: question.id,
        choice:
          typeof selections[question.id] === 'number' ? selections[question.id] : null,
      }));
      const data = await postJson(`/api/test-attempts/${test.attemptId}/submit`, { answers });
      setResult(data);
      setPhase('result');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setPhase('active');
    }
  }

  if (phase === 'result' && result) {
    return (
      <div className="stack">
        <section className={styles.panel} aria-labelledby="topic-test-result">
          <div className={styles.resultTop}>
            <div
              className={`${styles.scoreDial} ${
                result.passed ? styles.scoreDialPass : styles.scoreDialFail
              }`}
              aria-hidden="true"
            >
              <span className={styles.scoreValue}>{result.score}%</span>
              <span className={styles.scoreCaption}>
                {result.correctCount}/{result.totalCount}
              </span>
            </div>
            <div>
              <p className="eyebrow">{topic.title}</p>
              <h2 id="topic-test-result" className={styles.resultTitle}>
                {result.passed ? 'You passed' : 'Not passed yet'}
              </h2>
              <p className={styles.resultText}>
                {result.passed
                  ? `Great work. You scored ${result.score}% and this topic is marked complete.`
                  : `You scored ${result.score}%. You need ${result.passPercent}% to pass. Review the lesson and try again; the next test uses fresh questions.`}
              </p>
              <p className={styles.note}>
                Best score: {result.progress.bestScore}% · Attempts: {result.progress.attempts}
              </p>
            </div>
          </div>
          <div className={styles.actions}>
            <button type="button" className="btn btn-primary" onClick={startTest}>
              <IconRefresh size={17} />
              Try again with fresh questions
            </button>
            <Link href={`/topics/${topic.slug}`} className="btn btn-secondary">
              Back to lesson
            </Link>
            <Link href="/topics" className="btn btn-ghost">
              All topics
            </Link>
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="topic-test-review">
          <h2 id="topic-test-review" className={styles.sectionTitle} style={{ marginTop: 0 }}>
            Review your answers
          </h2>
          <QuizReview results={result.results} />
        </section>
      </div>
    );
  }

  if (test && (phase === 'active' || phase === 'submitting')) {
    const submitting = phase === 'submitting';
    const answeredCount = test.questions.filter(
      (question) => typeof selections[question.id] === 'number',
    ).length;

    return (
      <form className={styles.panel} onSubmit={handleSubmit} aria-label={`${topic.title} test`}>
        <div className={styles.questionMeta}>
          <span className="badge badge-primary">{topic.title}</span>
          <span className={`${styles.progressLabel}`} style={{ marginLeft: 'auto' }}>
            {answeredCount} of {test.questions.length} answered
          </span>
        </div>
        {error ? (
          <div className="alert alert-error" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
        {test.questions.map((question, questionIndex) => (
          <fieldset key={question.id} className={`${styles.fieldset} ${styles.questionBlock}`}>
            <legend className={styles.questionText}>
              <span className={styles.questionNumber}>Question {questionIndex + 1}</span>
              {question.question}
            </legend>
            <div className={styles.optionList}>
              {question.choices.map((choice, choiceIndex) => {
                const checked = selections[question.id] === choiceIndex;
                return (
                  <label
                    key={choiceIndex}
                    className={`${styles.option} ${checked ? styles.optionSelected : ''}`}
                  >
                    <input
                      type="radio"
                      className={styles.radio}
                      name={`test-${question.id}`}
                      checked={checked}
                      onChange={() =>
                        setSelections((previous) => ({
                          ...previous,
                          [question.id]: choiceIndex,
                        }))
                      }
                      disabled={submitting}
                    />
                    <span>{choice}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
        <div className={styles.navRow}>
          <p className={styles.note}>Unanswered questions count as wrong.</p>
          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? (
              <span className="spinner" aria-hidden="true" />
            ) : (
              <IconCheck size={18} />
            )}
            {submitting ? 'Checking answers…' : 'Submit answers'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="topic-test-intro">
      <h2 id="topic-test-intro" className={styles.introTitle}>
        Ready for the {topic.title} test?
      </h2>
      <p className={styles.introText}>
        This short test checks what you understood from the lesson. It is normal to retake it.
      </p>
      <ul className={styles.rules}>
        <li>
          {Math.min(questionCount, 5)} questions are drawn from this topic&apos;s question bank.
        </li>
        <li>You need 80% or more to pass. That means 4 of 5 questions correct.</li>
        <li>Unanswered questions count as wrong. Guessing is allowed, but read carefully first.</li>
        <li>If you retake the test, the next attempt skips the questions from your last attempt.</li>
        <li>Passing marks the topic complete and saves your best score.</li>
      </ul>
      {progress && progress.bestScore !== null && progress.bestScore !== undefined ? (
        <p className={styles.note}>
          Best score so far: <strong>{progress.bestScore}%</strong> ·{' '}
          {progress.completed ? 'Completed' : 'Not passed yet'} · {progress.attempts} attempt
          {progress.attempts === 1 ? '' : 's'}.
        </p>
      ) : null}
      {!hasEnoughQuestions ? (
        <div className="alert alert-warning" role="status">
          <p>This topic does not have enough test questions yet. Please check back later.</p>
        </div>
      ) : null}
      {error ? (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
      <div className={styles.actions}>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={startTest}
          disabled={!hasEnoughQuestions || phase === 'loading'}
        >
          {phase === 'loading' ? <span className="spinner" aria-hidden="true" /> : null}
          {phase === 'loading' ? 'Preparing your test…' : 'Start test'}
        </button>
        <Link href={`/topics/${topic.slug}`} className="btn btn-secondary">
          Back to lesson
        </Link>
      </div>
    </section>
  );
}

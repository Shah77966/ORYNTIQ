'use client';

import { useId, useState } from 'react';
import { NOTE_MAX_LENGTH, isNoteDirty } from '@/lib/study-tools.js';
import styles from './StudyTools.module.css';

export default function LessonNotes({ slug, initialNote = '' }) {
  const [savedBody, setSavedBody] = useState(initialNote);
  const [draft, setDraft] = useState(initialNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const titleId = useId();
  const fieldId = useId();
  const dirty = isNoteDirty(draft, savedBody);
  const status = saving
    ? 'Saving…'
    : error
      ? 'Could not save'
      : dirty
        ? 'Unsaved changes'
        : feedback || (savedBody ? 'Saved to your account' : 'No note yet');

  function handleChange(event) {
    setDraft(event.target.value);
    setError('');
    setFeedback('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const response = await fetch(`/api/topics/${slug}/note`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft }),
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error?.message || 'Could not save your note. Please try again.');
      }
      const saved = data?.note ?? '';
      setSavedBody(saved);
      setDraft(saved);
      setFeedback(saved ? 'Note saved' : 'Note cleared');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your note. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.notes} aria-labelledby={titleId}>
      <div className={styles.notesHead}>
        <div>
          <p className={styles.eyebrow}>Personal study</p>
          <h2 id={titleId} className={styles.notesTitle}>
            My notes
          </h2>
          <p className={styles.notesHelp}>
            Only you can see these notes. Write down what clicked, a question you still have, or
            something to revisit.
          </p>
        </div>
        <span className="badge">
          {draft.length} / {NOTE_MAX_LENGTH}
        </span>
      </div>
      <form className={styles.noteForm} onSubmit={handleSubmit}>
        <label htmlFor={fieldId} className={styles.noteLabel}>
          Write a note
        </label>
        <textarea
          id={fieldId}
          className={styles.noteInput}
          value={draft}
          onChange={handleChange}
          maxLength={NOTE_MAX_LENGTH}
          rows={5}
          placeholder="What clicked? What do you want to remember or revisit?"
        />
        <div className={styles.noteFoot}>
          <p className={styles.noteStatus} role="status" aria-live="polite">
            {status}
          </p>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!dirty || saving}>
            {saving ? 'Saving…' : 'Save note'}
          </button>
        </div>
        {error ? (
          <p className={styles.noteError} role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </section>
  );
}

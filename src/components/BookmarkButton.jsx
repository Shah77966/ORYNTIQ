'use client';

import { useState } from 'react';
import { IconBookmark } from './icons.jsx';
import styles from './StudyTools.module.css';

export default function BookmarkButton({ slug, initialBookmarked = false }) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function toggleBookmark() {
    if (saving) return;
    const next = !bookmarked;
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/topics/${slug}/bookmark`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookmarked: next }),
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error?.message || 'Could not update your bookmark. Please try again.');
      }
      setBookmarked(Boolean(data?.bookmarked));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update your bookmark. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <span className={styles.bookmarkWrap}>
      <button
        type="button"
        className={`btn ${bookmarked ? 'btn-primary' : 'btn-secondary'}`}
        aria-pressed={bookmarked}
        onClick={toggleBookmark}
        disabled={saving}
      >
        <IconBookmark size={17} fill={bookmarked ? 'currentColor' : 'none'} />
        {bookmarked ? 'Bookmarked' : 'Bookmark'}
      </button>
      {error ? (
        <span className={styles.inlineError} role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}

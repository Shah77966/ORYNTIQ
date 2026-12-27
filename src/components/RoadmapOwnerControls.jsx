'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteJson, patchJson } from '@/lib/fetch-json.js';
import { IconGlobe, IconLink, IconLock, IconTrash } from './icons.jsx';
import styles from './Roadmap.module.css';

export default function RoadmapOwnerControls({ roadmapId, initialPublic }) {
  const router = useRouter();
  const [isPublic, setIsPublic] = useState(Boolean(initialPublic));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const sharePath = `/roadmaps/${roadmapId}`;
  const apiPath = `/api/roadmaps/${roadmapId}`;

  async function togglePublic(event) {
    const next = event.target.checked;
    const previous = isPublic;
    setError('');
    setCopied(false);
    setIsPublic(next);
    setBusy('share');
    try {
      const data = await patchJson(apiPath, { isPublic: next });
      setIsPublic(Boolean(data.roadmap?.isPublic));
      router.refresh();
    } catch (err) {
      setIsPublic(previous);
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function copyLink() {
    setError('');
    try {
      const url = `${window.location.origin}${sharePath}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError('Could not copy the link. Copy it from the address bar instead.');
    }
  }

  async function removeRoadmap() {
    if (!window.confirm('Delete this roadmap? This cannot be undone.')) return;
    setError('');
    setBusy('delete');
    try {
      await deleteJson(apiPath);
      router.push('/roadmaps');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  }

  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
      <div className={styles.ownerControls}>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={togglePublic}
            disabled={busy !== ''}
          />
          <span>
            <IconGlobe size={16} />
            Share with a public link
          </span>
        </label>
        {isPublic ? (
          <div className={styles.shareRow}>
            <code className={styles.shareCode}>{sharePath}</code>
            <button type="button" className="btn btn-secondary btn-sm" onClick={copyLink}>
              <IconLink size={15} />
              {copied ? 'Copied!' : 'Copy public link'}
            </button>
          </div>
        ) : (
          <span className={styles.note}>
            <IconLock size={14} />
            Private — only you can open this roadmap.
          </span>
        )}
        <div className="spacer" />
        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={removeRoadmap}
          disabled={busy !== ''}
        >
          {busy === 'delete' ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <IconTrash size={15} />
          )}
          Delete roadmap
        </button>
      </div>
      {error ? (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
    </div>
  );
}

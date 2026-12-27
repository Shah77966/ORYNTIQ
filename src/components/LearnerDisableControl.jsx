'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/fetch-json.js';
import { IconLock, IconRefresh } from './icons.jsx';

export default function LearnerDisableControl({ userId, initialDisabled }) {
  const router = useRouter();
  const [disabled, setDisabled] = useState(Boolean(initialDisabled));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function toggle() {
    const next = !disabled;
    if (
      next &&
      !window.confirm(
        'Disable this account? They will be signed out and cannot sign in until re-enabled.',
      )
    ) {
      return;
    }
    setError('');
    setBusy(true);
    try {
      const data = await postJson(`/api/admin/learners/${userId}/disable`, { disabled: next });
      setDisabled(Boolean(data.user?.disabled));
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
      <button
        type="button"
        className={`btn ${disabled ? 'btn-secondary' : 'btn-danger'}`}
        onClick={toggle}
        disabled={busy}
      >
        {busy ? (
          <span className="spinner" aria-hidden="true" />
        ) : disabled ? (
          <IconRefresh size={16} />
        ) : (
          <IconLock size={16} />
        )}
        {disabled ? 'Re-enable account' : 'Disable account'}
      </button>
      {error ? (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}
    </div>
  );
}

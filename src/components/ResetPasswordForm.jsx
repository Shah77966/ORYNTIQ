'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import styles from './AuthForm.module.css';

export default function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');
  const [invalidToken, setInvalidToken] = useState(!token);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const nextFields = {};
    if (password.length < 10) nextFields.password = 'Use at least 10 characters.';
    else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      nextFields.password = 'Include at least one letter and one number.';
    }
    if (confirm !== password) nextFields.confirm = 'The passwords do not match.';
    if (Object.keys(nextFields).length > 0) {
      setFields(nextFields);
      return;
    }
    setFields({});
    setPending(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const serverFields = data?.error?.fields ?? {};
        setFields(serverFields);
        if (data?.error?.code === 'INVALID_TOKEN') {
          setInvalidToken(true);
          setError(data.error.message);
        } else if (!data?.error?.fields) {
          setError(data?.error?.message ?? 'Could not reset your password. Please try again.');
        }
        setPending(false);
        return;
      }
      setDone(true);
      setPending(false);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
      setPending(false);
    }
  }

  if (invalidToken) {
    return (
      <section className={styles.card} aria-labelledby="reset-invalid-title">
        <div className={styles.header}>
          <h1 id="reset-invalid-title">This reset link does not work</h1>
          <p>{error || 'The link is missing its token, or it has expired.'}</p>
        </div>
        <Link href="/forgot-password" className="btn btn-primary btn-block">
          Request a new link
        </Link>
      </section>
    );
  }

  if (done) {
    return (
      <section className={styles.card} aria-labelledby="reset-done-title">
        <div className={styles.successPanel}>
          <span className={styles.successIcon} aria-hidden="true">
            ✓
          </span>
          <h1 id="reset-done-title">Password updated</h1>
          <p>Your old sessions were signed out. Sign in with your new password.</p>
          <Link href="/signin?reset=1" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="reset-title">
      <div className={styles.header}>
        <h1 id="reset-title">Choose a new password</h1>
        <p>Use at least 10 characters, with a letter and a number.</p>
      </div>

      {error ? (
        <div className={`alert alert-error ${styles.alertSpacing}`} role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="label" htmlFor="reset-password">
            New password
          </label>
          <input
            id="reset-password"
            name="password"
            type="password"
            className="input"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={fields.password ? 'true' : undefined}
            aria-describedby={fields.password ? 'reset-password-error' : undefined}
          />
          {fields.password ? (
            <p className="error-text" id="reset-password-error" role="alert">
              {fields.password}
            </p>
          ) : null}
        </div>
        <div className="field">
          <label className="label" htmlFor="reset-confirm">
            Repeat new password
          </label>
          <input
            id="reset-confirm"
            name="confirm"
            type="password"
            className="input"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            aria-invalid={fields.confirm ? 'true' : undefined}
            aria-describedby={fields.confirm ? 'reset-confirm-error' : undefined}
          />
          {fields.confirm ? (
            <p className="error-text" id="reset-confirm-error" role="alert">
              {fields.confirm}
            </p>
          ) : null}
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
          {pending ? <span className="spinner" aria-hidden="true" /> : null}
          {pending ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </section>
  );
}

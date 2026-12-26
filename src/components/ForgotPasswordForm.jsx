'use client';

import { useState } from 'react';
import Link from 'next/link';
import styles from './AuthForm.module.css';

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = data?.error?.fields?.email ?? data?.error?.message;
        setError(message ?? 'Could not send the reset link. Please try again.');
        setPending(false);
        return;
      }
      setSent(true);
      setPending(false);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
      setPending(false);
    }
  }

  if (sent) {
    return (
      <section className={styles.card} aria-labelledby="forgot-sent-title">
        <div className={styles.successPanel}>
          <span className={styles.successIcon} aria-hidden="true">
            ✓
          </span>
          <h1 id="forgot-sent-title">Check your email</h1>
          <p>
            If an account exists for <strong>{email}</strong>, we sent a reset link. The link works
            once and expires in 30 minutes.
          </p>
          <Link href="/signin" className="btn btn-primary">
            Back to sign in
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="forgot-title">
      <div className={styles.header}>
        <h1 id="forgot-title">Forgot your password?</h1>
        <p>Enter your email and we will send you a link to choose a new password.</p>
      </div>

      {error ? (
        <div className={`alert alert-error ${styles.alertSpacing}`} role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label className="label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
          {pending ? <span className="spinner" aria-hidden="true" /> : null}
          {pending ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <p className={styles.footerText}>
        Remembered it? <Link href="/signin">Sign in</Link>
      </p>
    </section>
  );
}

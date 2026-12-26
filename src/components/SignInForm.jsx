'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { safeNextPath } from '@/lib/urls.js';
import styles from './AuthForm.module.css';

export default function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const resetDone = searchParams.get('reset') === '1';
  const next = safeNextPath(searchParams.get('next'));

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const result = await signIn('credentials', { redirect: false, email, password });
      if (!result || result.error) {
        setError(
          'Email or password is incorrect. If you tried several times, wait a few minutes and try again.',
        );
        setPending(false);
        return;
      }
      router.replace(next ?? '/dashboard');
      router.refresh();
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="signin-title">
      <div className={styles.header}>
        <h1 id="signin-title">Welcome back</h1>
        <p>Sign in to continue your learning path.</p>
      </div>

      {resetDone ? (
        <div className={`alert alert-success ${styles.alertSpacing}`} role="status">
          <p>Your password was updated. Sign in with your new password.</p>
        </div>
      ) : null}

      {error ? (
        <div className={`alert alert-error ${styles.alertSpacing}`} role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate={false}>
        <div className="field">
          <label className="label" htmlFor="signin-email">
            Email
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? 'true' : undefined}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="signin-password">
            Password
          </label>
          <input
            id="signin-password"
            name="password"
            type="password"
            className="input"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={error ? 'true' : undefined}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
          {pending ? <span className="spinner" aria-hidden="true" /> : null}
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className={styles.linksRow}>
        <Link href="/forgot-password">Forgot your password?</Link>
        <Link href="/signup">Create an account</Link>
      </div>
      <p className={styles.footerText}>New here? Your progress is saved after your first sign-in.</p>
    </section>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import styles from './AuthForm.module.css';

const EMPTY_FIELDS = { name: '', email: '', password: '', confirm: '' };

export default function SignUpForm() {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY_FIELDS);
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  function update(name) {
    return (event) => setValues((prev) => ({ ...prev, [name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const nextFields = {};
    if (values.password.length < 10) nextFields.password = 'Use at least 10 characters.';
    else if (!/[A-Za-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
      nextFields.password = 'Include at least one letter and one number.';
    }
    if (values.confirm !== values.password) nextFields.confirm = 'The passwords do not match.';
    if (Object.keys(nextFields).length > 0) {
      setFields(nextFields);
      return;
    }
    setFields({});
    setPending(true);
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          password: values.password,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const serverFields = data?.error?.fields ?? {};
        setFields(serverFields);
        if (!data?.error?.fields) {
          setError(data?.error?.message ?? 'Could not create your account. Please try again.');
        }
        setPending(false);
        return;
      }
      const result = await signIn('credentials', {
        redirect: false,
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      if (result && !result.error) {
        router.replace('/dashboard?welcome=1');
        router.refresh();
      } else {
        router.replace('/signin');
      }
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
      setPending(false);
    }
  }

  function fieldProps(name) {
    return {
      value: values[name],
      onChange: update(name),
      'aria-invalid': fields[name] ? 'true' : undefined,
      'aria-describedby': fields[name] ? `${name}-error` : undefined,
    };
  }

  function fieldError(name) {
    if (!fields[name]) return null;
    return (
      <p className="error-text" id={`${name}-error`} role="alert">
        {fields[name]}
      </p>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="signup-title">
      <div className={styles.header}>
        <h1 id="signup-title">Create your account</h1>
        <p>Start with the entry quiz and get a personal starting point.</p>
      </div>

      {error ? (
        <div className={`alert alert-error ${styles.alertSpacing}`} role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="label" htmlFor="signup-name">
            Name <span className="muted">(optional)</span>
          </label>
          <input
            id="signup-name"
            name="name"
            type="text"
            className="input"
            autoComplete="name"
            maxLength={80}
            {...fieldProps('name')}
          />
          {fieldError('name')}
        </div>
        <div className="field">
          <label className="label" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            required
            {...fieldProps('email')}
          />
          {fieldError('email')}
        </div>
        <div className="field">
          <label className="label" htmlFor="signup-password">
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            className="input"
            autoComplete="new-password"
            required
            {...fieldProps('password')}
          />
          <p className="help">At least 10 characters, with at least one letter and one number.</p>
          {fieldError('password')}
        </div>
        <div className="field">
          <label className="label" htmlFor="signup-confirm">
            Repeat password
          </label>
          <input
            id="signup-confirm"
            name="confirm"
            type="password"
            className="input"
            autoComplete="new-password"
            required
            {...fieldProps('confirm')}
          />
          {fieldError('confirm')}
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
          {pending ? <span className="spinner" aria-hidden="true" /> : null}
          {pending ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className={styles.footerText}>
        Already have an account? <Link href="/signin">Sign in</Link>
      </p>
    </section>
  );
}

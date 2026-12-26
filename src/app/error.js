'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import styles from '@/components/Status.module.css';

export default function ErrorPage({ error, reset }) {
  useEffect(() => {
    console.error('client.error_boundary', error?.digest ?? 'no-digest');
  }, [error]);

  return (
    <div className={styles.wrap}>
      <div className={styles.card} role="alert">
        <div className={styles.code}>Oops</div>
        <h1>Something went wrong</h1>
        <p>A problem stopped this page from loading. Your progress is safe. Try again or go back.</p>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/dashboard" className="btn btn-secondary">
            Go to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

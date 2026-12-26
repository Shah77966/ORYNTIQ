import Link from 'next/link';
import styles from '@/components/Status.module.css';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <div className={styles.code}>404</div>
        <h1>We could not find that page</h1>
        <p>The link may be old, or the page may be private.</p>
        <div className={styles.actions}>
          <Link href="/dashboard" className="btn btn-primary">
            Go to dashboard
          </Link>
          <Link href="/" className="btn btn-secondary">
            Go to home
          </Link>
        </div>
      </div>
    </div>
  );
}

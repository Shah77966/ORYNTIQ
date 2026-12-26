import styles from '@/components/Status.module.css';

export default function Loading() {
  return (
    <div className={styles.loadingWrap} role="status" aria-live="polite">
      <span className={styles.loadingDot} aria-hidden="true" />
      <span>Loading your page…</span>
    </div>
  );
}

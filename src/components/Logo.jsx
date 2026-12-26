import Link from 'next/link';
import styles from './Logo.module.css';

export default function Logo({ href = '/', compact = false, idSuffix = '' }) {
  const gradientId = `ai-lm-logo${idSuffix}`;
  return (
    <Link href={href} className={styles.logo} aria-label="AI Learning Map home">
      <span className={styles.mark} aria-hidden="true">
        <svg viewBox="0 0 32 32" width="32" height="32" role="presentation">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#0d9488" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="30" height="30" rx="9" fill={`url(#${gradientId})`} />
          <path
            d="M8 21.5c3.2-6.4 6.4-9.6 9.6-9.6 2.4 0 3.2 1.6 4.8 3.2 1.6 1.6 2.8 2 4.1 2"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="9" cy="21.5" r="2.3" fill="#ffffff" />
          <circle cx="16" cy="13.3" r="2.3" fill="#ffffff" />
          <circle cx="23.6" cy="17.2" r="2.3" fill="#ffffff" />
        </svg>
      </span>
      {!compact && (
        <span className={styles.text}>
          <span className={styles.name}>AI Learning Map</span>
          <span className={styles.tag}>Learn clearly. Build confidently.</span>
        </span>
      )}
    </Link>
  );
}

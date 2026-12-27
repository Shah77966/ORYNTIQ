import Link from 'next/link';
import styles from './Admin.module.css';

const LINKS = [
  { key: 'overview', href: '/admin', label: 'Overview' },
  { key: 'learners', href: '/admin/learners', label: 'Learners' },
  { key: 'content', href: '/admin/content', label: 'Content' },
];

export default function AdminNav({ active }) {
  return (
    <nav className={styles.tabs} aria-label="Admin sections">
      {LINKS.map((link) => (
        <Link
          key={link.key}
          href={link.href}
          className={`${styles.tab} ${active === link.key ? styles.tabActive : ''}`}
          aria-current={active === link.key ? 'page' : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

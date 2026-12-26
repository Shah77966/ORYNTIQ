import Link from 'next/link';
import Logo from '@/components/Logo.jsx';
import ThemeToggle from '@/components/ThemeToggle.jsx';
import styles from './auth.module.css';

export default function AuthLayout({ children }) {
  return (
    <div className={styles.shell}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <header className={styles.top}>
        <Logo />
        <ThemeToggle label={false} />
      </header>
      <main id="main" className={styles.main}>
        {children}
      </main>
      <footer className={styles.foot}>
        <Link href="/">← Back to home</Link>
      </footer>
    </div>
  );
}
